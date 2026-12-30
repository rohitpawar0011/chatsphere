
import {
  Injectable,
  inject,
  signal,
  computed,
  effect
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, of, tap } from 'rxjs';

import { environment } from '../../../../environments/environment';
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
  MessageStatus,
  PresenceEvent,
  PresenceState,
  TypingEvent,
  TypingUser
} from '../models/chat.models';

@Injectable({
  providedIn: 'root'
})
export class ChatService {

  private readonly api = inject(Api);
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly websocket = inject(Websocket);

  private readonly _conversations = signal<Conversation[]>([]);
  readonly conversations = this._conversations.asReadonly();

  private readonly _onlineUsers = signal<Record<number, PresenceState>>({});
  readonly onlineUsers = this._onlineUsers.asReadonly();

  private readonly _typingUsers = signal<Record<string, TypingUser[]>>({});
  readonly typingUsers = this._typingUsers.asReadonly();

  private readonly typingTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly typingTimeoutMs = 3500;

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

    // Load or reset conversations and watch presence whenever authenticated user changes.
    effect((onCleanup) => {
      const currentUserId = this.authService.currentUser()?.id ?? null;

      if (currentUserId === null) {
        this.loadedForUserId = null;
        this._conversations.set([]);
        this._onlineUsers.set({});
        this._typingUsers.set({});
        this.clearAllTypingTimers();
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

      const stopPresence = this.websocket.watchPresence((event) => {
        this.handlePresenceEvent(event, currentUserId);
      });

      onCleanup(() => stopPresence());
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

      // Subscribe to typing indicator events for this conversation.
      const stopWatchingTyping = this.websocket.watchTyping(
        conversationId,
        (event: TypingEvent) => {
          this.handleTypingEvent(event, currentUserId);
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
                    ? this.getMessagePreview(messages[messages.length - 1])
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
        stopWatchingTyping();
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
    const currentUserId = this.authService.currentUser()?.id;
    let online = item.online ?? false;
    let lastSeenAt: string | null = item.lastSeenAt ?? null;

    if (item.type === 'PRIVATE' && currentUserId != null) {
      const otherUserId = item.memberIds.find(id => id !== currentUserId);
      if (otherUserId != null) {
        const livePresence = this._onlineUsers()[otherUserId];
        if (livePresence) {
          online = livePresence.online;
          lastSeenAt = livePresence.lastSeenAt;
        }
      }
    }

    return {
      id: String(item.id),
      name: item.name,
      initials: this.getInitials(item.name),
      online,
      lastSeenAt,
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
      deleted: message.deleted,
      attachments: message.attachments ?? []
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
          lastMessage: this.getMessagePreview(newMessage),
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
          lastMessage: this.getMessagePreview(lastMessage),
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
            ? this.getMessagePreview(messages[messages.length - 1])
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

  // Handle real-time presence events from /topic/presence.
  private handlePresenceEvent(event: PresenceEvent, currentUserId: number): void {
    this._onlineUsers.update(state => ({
      ...state,
      [event.userId]: {
        online: event.online,
        lastSeenAt: event.lastSeenAt
      }
    }));

    this._conversations.update(conversations =>
      conversations.map(conversation => {
        if (conversation.type !== 'PRIVATE') {
          return conversation;
        }

        const otherUserId = conversation.memberIds?.find(id => id !== currentUserId);
        if (otherUserId !== event.userId) {
          return conversation;
        }

        return {
          ...conversation,
          online: event.online,
          lastSeenAt: event.online ? null : event.lastSeenAt
        };
      })
    );
  }

  // Handle typing events from /topic/conversations/{id}/typing with auto-clear timeout.
  private handleTypingEvent(event: TypingEvent, currentUserId: number): void {
    if (event.userId === currentUserId) {
      return;
    }

    const conversationId = String(event.conversationId);
    const timerKey = `${conversationId}:${event.userId}`;
    const existingTimer = this.typingTimers.get(timerKey);
    if (existingTimer) {
      clearTimeout(existingTimer);
      this.typingTimers.delete(timerKey);
    }

    if (!event.isTyping) {
      this.removeTypingUser(conversationId, event.userId);
      return;
    }

    const conversation = this._conversations().find(c => c.id === conversationId);
    const displayName = event.displayName?.trim()
      || (conversation?.type === 'PRIVATE' ? conversation.name : 'Someone');

    this._typingUsers.update(map => {
      const current = map[conversationId] ?? [];
      const filtered = current.filter(user => user.userId !== event.userId);
      return {
        ...map,
        [conversationId]: [...filtered, { userId: event.userId, displayName }]
      };
    });

    const timeout = setTimeout(() => {
      this.typingTimers.delete(timerKey);
      this.removeTypingUser(conversationId, event.userId);
    }, this.typingTimeoutMs);
    this.typingTimers.set(timerKey, timeout);
  }

  private removeTypingUser(conversationId: string, userId: number): void {
    this._typingUsers.update(map => {
      const current = map[conversationId];
      if (!current) {
        return map;
      }
      const next = current.filter(user => user.userId !== userId);
      if (next.length === current.length) {
        return map;
      }
      const updated = { ...map };
      if (next.length === 0) {
        delete updated[conversationId];
      } else {
        updated[conversationId] = next;
      }
      return updated;
    });
  }

  private clearAllTypingTimers(): void {
    this.typingTimers.forEach(timer => clearTimeout(timer));
    this.typingTimers.clear();
  }

  // Human-readable typing indicator text for a conversation.
  getTypingLabel(conversationId: string): string {
    const users = this._typingUsers()[conversationId] ?? [];
    if (users.length === 0) {
      return '';
    }
    if (users.length === 1) {
      return `${users[0].displayName} is typing...`;
    }
    if (users.length === 2) {
      return `${users[0].displayName} and ${users[1].displayName} are typing...`;
    }
    return `${users.length} people are typing...`;
  }

  // Publish typing indicator for the currently selected conversation.
  sendTyping(isTyping: boolean): boolean {
    const conversationId = this.selectedConversationId();
    if (!conversationId) {
      return false;
    }
    return this.websocket.sendTyping(conversationId, isTyping);
  }

  // Upload a file or image attachment as a message (deduped against STOMP echo).
  uploadAttachment(
    conversationId: string | number,
    file: File,
    content?: string
  ): Observable<MessageResponse> {
    const currentUserId = this.authService.currentUser()?.id;
    const formData = new FormData();
    formData.append('conversationId', String(conversationId));
    formData.append('file', file);
    if (content && content.trim()) {
      formData.append('content', content.trim());
    }

    return this.api.post<MessageResponse>('messages/attachments', formData).pipe(
      tap(response => {
        if (currentUserId != null) {
          this.handleIncomingMessage(response, currentUserId);
        }
      })
    );
  }

  // Download an attachment file as an authenticated Blob (JWT added by authInterceptor).
  downloadAttachmentBlob(attachmentId: number): Observable<Blob> {
    return this.http.get(
      `${environment.apiUrl}/attachments/${attachmentId}/download`,
      { responseType: 'blob' }
    );
  }

  private getMessagePreview(message: Message): string {
    if (message.content) {
      return message.content;
    }
    const firstAttachment = message.attachments?.[0];
    if (firstAttachment) {
      return `📎 ${firstAttachment.originalFileName}`;
    }
    return '';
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
