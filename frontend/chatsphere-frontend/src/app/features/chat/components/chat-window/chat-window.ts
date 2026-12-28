import { Component, effect, inject, signal } from '@angular/core';
import { LucideInfo } from '@lucide/angular';

import { RelativeTimePipe } from '../../../../shared/pipes/relative-time-pipe';
import { ChatService } from '../../services/chat';
import { GroupDetailsPanel } from '../../../groups/components/group-details-panel/group-details-panel';
import { MessageList } from '../message-list/message-list';
import { MessageInput } from '../message-input/message-input';

@Component({
  selector: 'app-chat-window',
  standalone: true,
  imports: [
    MessageList,
    MessageInput,
    GroupDetailsPanel,
    RelativeTimePipe,
    LucideInfo
  ],
  templateUrl: './chat-window.html',
  styleUrl: './chat-window.css'
})
export class ChatWindow {

  protected readonly chatService = inject(ChatService);
  protected readonly isGroupDetailsOpen = signal(false);

  constructor() {
    // Close the group details drawer whenever switching away from a group chat.
    effect(() => {
      const conversation = this.chatService.selectedConversation();
      if (!conversation || conversation.type !== 'GROUP') {
        this.isGroupDetailsOpen.set(false);
      }
    });
  }

  toggleGroupDetails(): void {
    const conversation = this.chatService.selectedConversation();
    if (conversation?.type !== 'GROUP') {
      return;
    }
    this.isGroupDetailsOpen.update(open => !open);
  }

  closeGroupDetails(): void {
    this.isGroupDetailsOpen.set(false);
  }

  goBack(): void {
    this.isGroupDetailsOpen.set(false);
    this.chatService.clearSelectedConversation();
  }
}
