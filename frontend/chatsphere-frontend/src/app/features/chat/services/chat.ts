
import {
  Injectable,
  inject,
  signal,
  computed,
  effect
} from '@angular/core';

import { Api } from '../../../core/services/api';
import { AuthService } from '../../../core/services/auth';
import { Websocket } from '../../../core/services/websocket';

import {
  Conversation,
  ConversationResponse,
  Message,
  MessageResponse,
  MessagePageResponse,
  IncomingChatMessage
} from '../models/chat.models';

@Injectable({
  providedIn: 'root'
})
export class ChatService {

  private readonly api = inject(Api);
  private readonly authService = inject(AuthService);
  private readonly websocket = inject(Websocket);

  private _conversations = signal<Conversation[]>([]);

  readonly conversations = this._conversations.asReadonly();

  readonly selectedConversationId = signal<string | null>(null);

  readonly selectedConversation = computed(() =>
    this.conversations().find(
      conversation =>
        conversation.id === this.selectedConversationId()
    ) ?? null
  );

  constructor() {

    this.loadConversations();

    // Load history and subscribe to real-time messages
    // whenever the selected conversation changes.
    effect((onCleanup) => {

      const conversationId = this.selectedConversationId();
      const currentUserId = this.authService.currentUser()?.id;

      if (!conversationId || currentUserId == null) {
        return;
      }

      // Subscribe to incoming messages.
      const stopWatching = this.websocket.watchMessages(
        `/topic/conversations/${conversationId}`,
        (message: IncomingChatMessage) => {

          this.handleIncomingMessage(message, currentUserId);

          // Acknowledge delivery only for messages from other users.
          if (message.senderId !== currentUserId) {
            this.acknowledgeDelivery(message.id);
          }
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

            // Acknowledge previously received messages as well.
            response.content.forEach(message => {
              if (message.senderId !== currentUserId) {
                this.acknowledgeDelivery(message.id);
              }
            });

            this._conversations.update(conversations =>
              conversations.map(conversation => {

                if (conversation.id !== conversationId) {
                  return conversation;
                }

                // Merge history with messages received while loading.
                const messageMap = new Map<string, Message>();

                [...history, ...conversation.messages].forEach(message => {
                  messageMap.set(message.id, message);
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

          const conversations: Conversation[] = response.map(item => ({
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
          }));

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

  // Convert backend message to frontend message model.
  private mapMessage(
    message: MessageResponse | IncomingChatMessage,
    currentUserId: number
  ): Message {

    return {
      id: String(message.id),
      content: message.content,
      sender: message.senderId === currentUserId
        ? 'me'
        : 'other',
      createdAt: new Date(message.createdAt),
      status: message.senderId === currentUserId
        ? 'sent'
        : 'delivered',
      senderId: message.senderId,
      senderName: message.senderName,
      senderProfilePicture: message.senderProfilePicture,
      updatedAt: new Date(message.updatedAt),
      deleted: message.deleted
    };
  }

  // Handle incoming WebSocket messages.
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

  // Send delivery acknowledgement to backend.
  private acknowledgeDelivery(messageId: number): void {

    const sent = this.websocket.send(
      `/app/messages/${messageId}/delivered`,
      {}
    );

    if (!sent) {
      console.warn(
        `Delivery acknowledgement could not be sent for message ${messageId}`
      );
    }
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
