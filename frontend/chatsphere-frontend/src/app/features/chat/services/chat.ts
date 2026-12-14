
import {
  Injectable,
  inject,
  signal,
  computed,
  effect
} from '@angular/core';

import { Api } from '../../../core/services/api';
import { AuthService } from '../../../core/services/auth';

import {
  Conversation,
  ConversationResponse,
  MessageResponse,
  MessagePageResponse
} from '../models/chat.models';

@Injectable({
  providedIn: 'root'
})
export class ChatService {

  private readonly api = inject(Api);
  private readonly authService = inject(AuthService);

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

    // Automatically load messages when the selected conversation changes.
    effect((onCleanup) => {

      const conversationId = this.selectedConversationId();
      const currentUserId = this.authService.currentUser()?.id;

      if (!conversationId || currentUserId == null) {
        return;
      }

      const subscription = this.api
        .get<MessagePageResponse>(
          `messages/conversation/${conversationId}?page=0&size=20`
        )
        .subscribe({
          next: (response) => {

            // Backend returns newest messages first.
            // Reverse them so the chat displays oldest first.
            const messages = [...response.content]
              .reverse()
              .map(message =>
                this.mapMessage(message, currentUserId)
              );

            this._conversations.update(conversations =>
              conversations.map(conversation =>
                conversation.id === conversationId
                  ? {
                      ...conversation,
                      messages,
                      lastMessage:
                        messages.length > 0
                          ? messages[messages.length - 1].content
                          : '',
                      updatedAt:
                        messages.length > 0
                          ? messages[messages.length - 1].createdAt
                          : conversation.updatedAt
                    }
                  : conversation
              )
            );
          },

          error: (error) => {
            console.error(
              'Failed to load conversation messages:',
              error
            );
          }
        });

      // Cancel the previous request when selection changes.
      onCleanup(() => subscription.unsubscribe());
    });
  }

  // Load conversations from backend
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

  // Convert backend message response to frontend message model
  private mapMessage(
    message: MessageResponse,
    currentUserId: number
  ) {
    return {
      id: String(message.id),
      content: message.content,
      sender: message.senderId === currentUserId
        ? 'me' as const
        : 'other' as const,
      createdAt: new Date(message.createdAt),
      status: message.senderId === currentUserId
        ? 'sent' as const
        : 'delivered' as const,
      senderId: message.senderId,
      senderName: message.senderName,
      senderProfilePicture: message.senderProfilePicture,
      updatedAt: new Date(message.updatedAt),
      deleted: message.deleted
    };
  }

  // Generate initials from conversation name
  private getInitials(name: string): string {

    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(part => part.charAt(0).toUpperCase())
      .join('');
  }

  // Select a conversation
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

  // Clear selected conversation
  clearSelectedConversation(): void {
    this.selectedConversationId.set(null);
  }

  // Temporary local message handling
  sendMessage(content: string): void {

    const conversationId = this.selectedConversationId();

    if (!conversationId) {
      return;
    }

    const newMessage = {
      id: crypto.randomUUID(),
      content,
      sender: 'me' as const,
      createdAt: new Date(),
      status: 'sent' as const
    };

    this._conversations.update(conversations =>
      conversations.map(conversation =>
        conversation.id === conversationId
          ? {
              ...conversation,
              messages: [...conversation.messages, newMessage],
              lastMessage: content,
              updatedAt: new Date()
            }
          : conversation
      )
    );
  }

  // Temporary incoming message handling
  receiveMessage(
    conversationId: string,
    content: string
  ): void {

    const newMessage = {
      id: crypto.randomUUID(),
      content,
      sender: 'other' as const,
      createdAt: new Date(),
      status: 'delivered' as const
    };

    this._conversations.update(conversations =>
      conversations.map(conversation =>
        conversation.id === conversationId
          ? {
              ...conversation,
              messages: [...conversation.messages, newMessage],
              lastMessage: content,
              updatedAt: new Date(),
              unreadCount:
                conversation.id === this.selectedConversationId()
                  ? conversation.unreadCount
                  : conversation.unreadCount + 1
            }
          : conversation
      )
    );
  }

  // Conversation search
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
