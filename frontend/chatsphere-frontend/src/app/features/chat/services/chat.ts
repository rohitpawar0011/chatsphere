
import {
  Injectable,
  inject,
  signal,
  computed,
  effect
} from '@angular/core';
import { Observable, map, of, tap } from 'rxjs';

import { Api } from '../../../core/services/api';
import { AuthService } from '../../../core/services/auth';
import { Websocket } from '../../../core/services/websocket';
import { UserSummary } from '../../../core/models/user.model';
import { GroupDetails } from '../../groups/models/group.models';

import {
  Conversation,
  ConversationResponse,
  Message,
  MessageResponse,
  MessagePageResponse,
  IncomingChatMessage,
  MessageSocketEvent,
  MessageReceiptEvent,
  MessageStatus
} from '../models/chat.models';

@Injectable({
  providedIn: 'root'
})
export class ChatService {

  private readonly api = inject(Api);
  private readonly authService = inject(AuthService);
  private readonly websocket = inject(Websocket);

  private readonly _conversations = signal<Conversation[]>([]);
  readonly conversations = this._conversations.asReadonly();

  readonly selectedConversationId = signal<string | null>(null);

  readonly selectedConversation = computed(() =>
    this.conversations().find(
      conversation =>
        conversation.id === this.selectedConversationId()
    ) ?? null
  );

  readonly groupConversations = computed(() =>
    this.conversations().filter(conversation => conversation.type === 'GROUP')
  );

  private readonly readAckSent = new Set<string>();
  private loadedForUserId: number | null = null;

  constructor() {

    // Load or reset conversations whenever authenticated user changes.
    effect(() => {
      const currentUserId = this.authService.currentUser()?.id ?? null;

      if (currentUserId === null) {
        this.loadedForUserId = null;
        this._conversations.set([]);
        this.selectedConversationId.set(null);
        this.readAckSent.clear();
        return;
      }

      if (this.loadedForUserId !== currentUserId) {
        this.loadedForUserId = currentUserId;
        this.readAckSent.clear();
        this.selectedConversationId.set(null);
        this.loadConversations();
      }
    });

    // Load history and subscribe to real-time events
    // whenever the selected conversation changes.
    effect((onCleanup) => {

      const conversationId = this.selectedConversationId();
      const currentUserId = this.authService.currentUser()?.id;

      if (!conversationId || currentUserId == null) {
        return;
      }

      // Subscribe to incoming typed conversation events.
      const stopWatching = this.websocket.watchConversationEvents(
        `/topic/conversations/${conversationId}`,
        (event: MessageSocketEvent) => {
          this.handleSocketEvent(event, currentUserId);
        }
      );

      // Load previous messages from REST API.
      const subscription = this.api
        .get<MessagePageResponse>(
          `messages/conversation/${conversationId}?page=0&size=20`
        )
        .subscribe({
          next: (response) => {

            const history = response.content
              .map(message =>
                this.mapMessage(message, currentUserId)
              );

            // Acknowledge read (and delivered) for messages from other users.
            response.content.forEach(message => {
              if (
                message.senderId !== currentUserId &&
                message.status !== 'read'
              ) {
                this.acknowledgeRead(message.id);
              }
            });

            this._conversations.update(conversations =>
              conversations.map(conversation => {

                if (conversation.id !== conversationId) {
                  return conversation;
                }

                // Merge history with messages received while loading.
                const messageMap = new Map<string, Message>();

                history.forEach(message => {
                  messageMap.set(message.id, message);
                });

                conversation.messages.forEach(message => {
                  const existing = messageMap.get(message.id);
                  if (!existing) {
                    messageMap.set(message.id, message);
                  } else {
                    // Keep the freshest content and highest receipt status.
                    messageMap.set(message.id, {
                      ...existing,
                      ...message,
                      status: this.pickHigherStatus(existing.status, message.status)
                    });
                  }
                });

                const messages = Array.from(messageMap.values())
                  .sort(
                    (a, b) =>
                      a.createdAt.getTime() - b.createdAt.getTime()
                  );

                return {
                  ...conversation,
                  messages,
                  lastMessage: messages.length > 0
                    ? messages[messages.length - 1].content
                    : '',
                  updatedAt: messages.length > 0
                    ? messages[messages.length - 1].createdAt
                    : conversation.updatedAt
                };
              })
            );
          },

          error: (error) => {
            console.error(
              'Failed to load conversation messages:',
              error
            );
          }
        });

      // Clean up when switching conversations.
      onCleanup(() => {
        subscription.unsubscribe();
        stopWatching();
      });
    });
  }

  // Load conversations from backend.
  loadConversations(): void {

    this.api.get<ConversationResponse[]>('conversations')
      .subscribe({
        next: (response) => {

          const conversations: Conversation[] = response.map(item =>
            this.mapConversation(item)
          );

          this._conversations.set(conversations);

          if (
            !this.selectedConversationId() &&
            conversations.length > 0
          ) {
            this.selectedConversationId.set(conversations[0].id);
          }
        },

        error: (error) => {
          console.error('Failed to load conversations:', error);
        }
      });
  }

  // Search other users by username or display name.
  searchUsers(query: string): Observable<UserSummary[]> {
    const trimmed = query.trim();

    if (!trimmed) {
      return of([]);
    }

    return this.api.get<UserSummary[]>(
      `users/search?q=${encodeURIComponent(trimmed)}`
    );
  }

  // Start (or reopen existing) 1:1 private conversation with target user.
  startPrivateConversation(targetUserId: number): Observable<Conversation> {
    return this.api.post<ConversationResponse>('conversations/private', {
      recipientUserId: targetUserId
    }).pipe(
      map(response => this.upsertConversation(response)),
      tap(conversation => {
        this.selectConversation(conversation.id);
      })
    );
  }

  // Add or update a group conversation in local state.
  addOrUpdateGroupConversation(
    group: GroupDetails,
    select = false
  ): Conversation {
    const memberIds = group.members.map(member => member.userId);
    const response: ConversationResponse = {
      id: group.id,
      name: group.name,
      type: 'GROUP',
      createdById: group.createdById,
      memberIds,
      profilePicture: null,
      createdAt: group.createdAt,
      updatedAt: group.updatedAt
    };

    const conversation = this.upsertConversation(response);

    if (select) {
      this.selectConversation(conversation.id);
    }

    return conversation;
  }

  // Remove a conversation from local state (e.g. after leaving a group).
  removeConversation(conversationId: string): void {
    this._conversations.update(conversations =>
      conversations.filter(conversation => conversation.id !== conversationId)
    );

    if (this.selectedConversationId() === conversationId) {
      this.selectedConversationId.set(null);
    }
  }

  private mapConversation(item: ConversationResponse): Conversation {
    return {
      id: String(item.id),
      name: item.name,
      initials: this.getInitials(item.name),
      online: false,
      lastMessage: '',
      updatedAt: new Date(item.updatedAt),
      unreadCount: 0,
      messages: [],
      type: item.type,
      memberIds: item.memberIds,
      profilePicture: item.profilePicture
    };
  }

  private upsertConversation(response: ConversationResponse): Conversation {
    const mapped = this.mapConversation(response);
    let result = mapped;

    this._conversations.update(conversations => {
      const existing = conversations.find(c => c.id === mapped.id);

      if (existing) {
        result = {
          ...existing,
          name: mapped.name,
          initials: mapped.initials,
          memberIds: mapped.memberIds,
          profilePicture: mapped.profilePicture
        };
        return [
          result,
          ...conversations.filter(c => c.id !== mapped.id)
        ];
      }

      return [mapped, ...conversations];
    });

    return result;
  }

  // Edit an existing message via REST (server broadcasts MESSAGE_UPDATED).
  editMessage(messageId: string, content: string): Observable<MessageResponse> {
    const currentUserId = this.authService.currentUser()?.id;

    return this.api.put<MessageResponse>(`messages/${messageId}`, {
      content: content.trim()
    }).pipe(
      tap(response => {
        if (currentUserId != null) {
          this.applyUpdatedMessage(response, currentUserId);
        }
      })
    );
  }

  // Delete an existing message via REST (server broadcasts MESSAGE_DELETED).
  deleteMessage(messageId: string): Observable<void> {
    const conversationId = this.selectedConversationId();

    return this.api.delete<void>(`messages/${messageId}`).pipe(
      tap(() => {
        if (conversationId) {
          this.removeMessage(conversationId, messageId);
        }
      })
    );
  }

  // Convert backend message to frontend message model.
  private mapMessage(
    message: MessageResponse | IncomingChatMessage,
    currentUserId: number
  ): Message {

    const defaultStatus: MessageStatus = message.senderId === currentUserId
      ? 'sent'
      : 'delivered';

    return {
      id: String(message.id),
      content: message.content,
      sender: message.senderId === currentUserId
        ? 'me'
        : 'other',
      createdAt: new Date(message.createdAt),
      status: message.status ?? defaultStatus,
      senderId: message.senderId,
      senderName: message.senderName,
      senderProfilePicture: message.senderProfilePicture,
      updatedAt: new Date(message.updatedAt),
      edited: message.edited ?? false,
      deleted: message.deleted
    };
  }

  // Dispatch incoming STOMP conversation events.
  private handleSocketEvent(
    event: MessageSocketEvent,
    currentUserId: number
  ): void {
    switch (event.type) {
      case 'MESSAGE_CREATED':
        if (event.message) {
          this.handleIncomingMessage(event.message, currentUserId);

          if (
            event.message.senderId !== currentUserId &&
            String(event.message.conversationId) === this.selectedConversationId()
          ) {
            this.acknowledgeRead(event.message.id);
          }
        }
        break;

      case 'MESSAGE_UPDATED':
        if (event.message) {
          this.applyUpdatedMessage(event.message, currentUserId);
        }
        break;

      case 'MESSAGE_DELETED':
        if (event.message) {
          this.removeMessage(
            String(event.message.conversationId),
            String(event.message.id)
          );
        }
        break;

      case 'MESSAGE_DELIVERED':
      case 'MESSAGE_READ':
        if (event.receipt) {
          this.applyReceiptUpdate(event.receipt);
        }
        break;
    }
  }

  // Handle incoming MESSAGE_CREATED event.
  private handleIncomingMessage(
    message: IncomingChatMessage,
    currentUserId: number
  ): void {

    const conversationId = String(message.conversationId);
    const newMessage = this.mapMessage(message, currentUserId);

    this._conversations.update(conversations =>
      conversations.map(conversation => {

        if (conversation.id !== conversationId) {
          return conversation;
        }

        // Prevent duplicate messages.
        if (conversation.messages.some(
          existing => existing.id === newMessage.id
        )) {
          return conversation;
        }

        const messages = [...conversation.messages, newMessage]
          .sort(
            (a, b) =>
              a.createdAt.getTime() - b.createdAt.getTime()
          );

        return {
          ...conversation,
          messages,
          lastMessage: newMessage.content,
          updatedAt: newMessage.createdAt
        };
      })
    );
  }

  // Apply MESSAGE_UPDATED event or REST edit response.
  private applyUpdatedMessage(
    message: MessageResponse | IncomingChatMessage,
    currentUserId: number
  ): void {
    const conversationId = String(message.conversationId);
    const updated = this.mapMessage(message, currentUserId);

    this._conversations.update(conversations =>
      conversations.map(conversation => {
        if (conversation.id !== conversationId) {
          return conversation;
        }

        const index = conversation.messages.findIndex(
          existing => existing.id === updated.id
        );

        if (index === -1) {
          return conversation;
        }

        const existing = conversation.messages[index];
        const messages = [...conversation.messages];
        messages[index] = {
          ...existing,
          ...updated,
          status: this.pickHigherStatus(existing.status, updated.status)
        };

        const lastMessage = messages[messages.length - 1];

        return {
          ...conversation,
          messages,
          lastMessage: lastMessage.content,
          updatedAt: conversation.updatedAt
        };
      })
    );
  }

  // Remove message on MESSAGE_DELETED event or REST delete response.
  private removeMessage(conversationId: string, messageId: string): void {
    this._conversations.update(conversations =>
      conversations.map(conversation => {
        if (conversation.id !== conversationId) {
          return conversation;
        }

        const messages = conversation.messages.filter(
          existing => existing.id !== messageId
        );

        if (messages.length === conversation.messages.length) {
          return conversation;
        }

        return {
          ...conversation,
          messages,
          lastMessage: messages.length > 0
            ? messages[messages.length - 1].content
            : '',
          updatedAt: messages.length > 0
            ? messages[messages.length - 1].createdAt
            : conversation.updatedAt
        };
      })
    );
  }

  // Apply MESSAGE_DELIVERED / MESSAGE_READ receipt updates without downgrading status.
  private applyReceiptUpdate(receipt: MessageReceiptEvent): void {
    const conversationId = String(receipt.conversationId);
    const messageId = String(receipt.messageId);

    this._conversations.update(conversations =>
      conversations.map(conversation => {
        if (conversation.id !== conversationId) {
          return conversation;
        }

        let changed = false;
        const messages = conversation.messages.map(message => {
          if (message.id !== messageId) {
            return message;
          }

          const nextStatus = this.pickHigherStatus(message.status, receipt.status);
          if (nextStatus === message.status) {
            return message;
          }

          changed = true;
          return {
            ...message,
            status: nextStatus
          };
        });

        return changed ? { ...conversation, messages } : conversation;
      })
    );
  }

  private pickHigherStatus(
    current: MessageStatus,
    incoming: MessageStatus
  ): MessageStatus {
    const rank: Record<MessageStatus, number> = {
      sent: 0,
      delivered: 1,
      read: 2
    };

    return rank[incoming] > rank[current] ? incoming : current;
  }

  // Send read (and delivery) acknowledgement to backend once per message.
  private acknowledgeRead(messageId: number): void {
    const key = String(messageId);
    if (this.readAckSent.has(key)) {
      return;
    }

    const sent = this.websocket.send(
      `/app/messages/${messageId}/read`,
      {}
    );

    if (sent) {
      this.readAckSent.add(key);
      return;
    }

    // Fallback to REST when WebSocket isn't connected yet so receipts still persist.
    this.api.put<void>(`messages/${messageId}/read`, {}).subscribe({
      next: () => {
        this.readAckSent.add(key);
      },
      error: (error) => {
        console.warn(
          `Read acknowledgement failed for message ${messageId}:`,
          error
        );
      }
    });
  }

  // Generate initials from conversation name.
  private getInitials(name: string): string {

    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(part => part.charAt(0).toUpperCase())
      .join('');
  }

  // Select a conversation.
  selectConversation(id: string): void {

    this.selectedConversationId.set(id);

    this._conversations.update(conversations =>
      conversations.map(conversation =>
        conversation.id === id
          ? { ...conversation, unreadCount: 0 }
          : conversation
      )
    );
  }

  // Clear selected conversation.
  clearSelectedConversation(): void {
    this.selectedConversationId.set(null);
  }

  // Send message through WebSocket.
  sendMessage(content: string): boolean {

    const conversationId = this.selectedConversationId();

    if (!conversationId) {
      return false;
    }

    return this.websocket.send(
      `/app/conversations/${conversationId}/messages`,
      {
        conversationId: Number(conversationId),
        content
      }
    );
  }

  // Conversation search.
  readonly searchTerm = signal('');

  readonly filteredConversations = computed(() => {

    const search = this.searchTerm().trim().toLowerCase();

    if (!search) {
      return this.conversations();
    }

    return this.conversations().filter(conversation =>
      conversation.name.toLowerCase().includes(search)
    );
  });

}
