import { Component, OnDestroy, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ChatService } from '../../services/chat';

import {
  LucidePaperclip,
  LucideSend
} from '@lucide/angular';

@Component({
  selector: 'app-message-input',
  standalone: true,
  imports: [
    FormsModule,
    LucidePaperclip,
    LucideSend
  ],
  templateUrl: './message-input.html',
  styleUrl: './message-input.css'
})
export class MessageInput implements OnDestroy {

  private readonly chatService = inject(ChatService);

  protected readonly message = signal('');

  private isCurrentlyTyping = false;
  private stopTypingTimer?: ReturnType<typeof setTimeout>;
  private readonly typingIdleMs = 2000;

  ngOnDestroy(): void {
    this.stopTyping();
  }

  onMessageChange(value: string): void {
    this.message.set(value);

    if (!value.trim()) {
      this.stopTyping();
      return;
    }

    if (!this.isCurrentlyTyping) {
      this.isCurrentlyTyping = true;
      this.chatService.sendTyping(true);
    }

    if (this.stopTypingTimer) {
      clearTimeout(this.stopTypingTimer);
    }
    this.stopTypingTimer = setTimeout(() => {
      this.stopTyping();
    }, this.typingIdleMs);
  }

  sendMessage(): void {

    const content = this.message().trim();

    if (!content) {
      return;
    }

    // Publish message through WebSocket.
    const sent = this.chatService.sendMessage(content);

    // Clear input and stop typing only if publishing succeeds.
    if (sent) {
      this.message.set('');
      this.stopTyping();
    }
  }

  handleKeydown(event: KeyboardEvent): void {

    if (event.key === 'Enter' && !event.shiftKey) {

      event.preventDefault();

      this.sendMessage();
    }
  }

  private stopTyping(): void {
    if (this.stopTypingTimer) {
      clearTimeout(this.stopTypingTimer);
      this.stopTypingTimer = undefined;
    }

    if (this.isCurrentlyTyping) {
      this.isCurrentlyTyping = false;
      this.chatService.sendTyping(false);
    }
  }
}
