
import { Component, inject, signal } from '@angular/core';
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
export class MessageInput {

  private readonly chatService = inject(ChatService);

  protected readonly message = signal('');

  sendMessage(): void {

    const content = this.message().trim();

    if (!content) {
      return;
    }

    // Publish message through WebSocket.
    const sent = this.chatService.sendMessage(content);

    // Clear input only if publishing succeeds.
    if (sent) {
      this.message.set('');
    }
  }

  handleKeydown(event: KeyboardEvent): void {

    if (event.key === 'Enter' && !event.shiftKey) {

      event.preventDefault();

      this.sendMessage();
    }
  }

}
