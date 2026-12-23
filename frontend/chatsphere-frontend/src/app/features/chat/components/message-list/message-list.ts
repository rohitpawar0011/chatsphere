
import {
  Component,
  inject,
  ElementRef,
  ViewChild,
  effect,
  afterNextRender,
  Injector,
  runInInjectionContext,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import {
  LucidePencil,
  LucideTrash2,
  LucideCheck,
  LucideX
} from '@lucide/angular';

import { RelativeTimePipe } from '../../../../shared/pipes/relative-time-pipe';
import { ConfirmationDialog } from '../../../../shared/components/confirmation-dialog/confirmation-dialog';
import { Message } from '../../models/chat.models';
import { ChatService } from '../../services/chat';

@Component({
  selector: 'app-message-list',
  standalone: true,
  imports: [
    FormsModule,
    MatDialogModule,
    RelativeTimePipe,
    LucidePencil,
    LucideTrash2,
    LucideCheck,
    LucideX
  ],
  templateUrl: './message-list.html',
  styleUrl: './message-list.css'
})
export class MessageList {

  protected readonly chatService = inject(ChatService);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);

  protected readonly editingMessageId = signal<string | null>(null);
  protected readonly editDraft = signal('');
  protected readonly isSavingEdit = signal(false);
  protected readonly editError = signal('');

  @ViewChild('messageContainer')
  private messageContainer?: ElementRef<HTMLDivElement>;

  private lastConversationId: string | null = null;
  private lastMessageCount = 0;

  constructor() {

    effect(() => {
      const conversation = this.chatService.selectedConversation();
      const conversationId = conversation?.id ?? null;
      const messageCount = conversation?.messages.length ?? 0;

      // Cancel active edit when switching conversations.
      if (conversationId !== this.lastConversationId) {
        this.cancelEdit();
      }

      const shouldScroll =
        conversationId !== this.lastConversationId ||
        messageCount > this.lastMessageCount;

      this.lastConversationId = conversationId;
      this.lastMessageCount = messageCount;

      if (!shouldScroll) {
        return;
      }

      runInInjectionContext(this.injector, () => {
        afterNextRender(() => {
          const container = this.messageContainer?.nativeElement;

          if (container) {
            container.scrollTo({
              top: container.scrollHeight,
              behavior: 'smooth'
            });
          }
        });
      });
    });

  }

  startEdit(message: Message): void {
    this.editingMessageId.set(message.id);
    this.editDraft.set(message.content);
    this.editError.set('');
  }

  cancelEdit(): void {
    this.editingMessageId.set(null);
    this.editDraft.set('');
    this.editError.set('');
    this.isSavingEdit.set(false);
  }

  saveEdit(message: Message): void {
    const trimmed = this.editDraft().trim();

    if (!trimmed) {
      this.editError.set('Message cannot be empty.');
      return;
    }

    if (trimmed === message.content) {
      this.cancelEdit();
      return;
    }

    this.isSavingEdit.set(true);
    this.editError.set('');

    this.chatService.editMessage(message.id, trimmed).subscribe({
      next: () => {
        this.cancelEdit();
      },
      error: (error) => {
        this.isSavingEdit.set(false);
        this.editError.set(
          error.error?.message || 'Failed to update message.'
        );
      }
    });
  }

  handleEditKeydown(event: KeyboardEvent, message: Message): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.saveEdit(message);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.cancelEdit();
    }
  }

  confirmDelete(message: Message): void {
    const dialogRef = this.dialog.open(ConfirmationDialog, {
      width: '400px',
      data: {
        title: 'Delete Message',
        message: 'Are you sure you want to delete this message?',
        confirmText: 'Delete',
        cancelText: 'Cancel'
      }
    });

    dialogRef.afterClosed().subscribe(confirmed => {
      if (confirmed === true) {
        this.chatService.deleteMessage(message.id).subscribe({
          error: (error) => {
            console.error('Failed to delete message:', error);
          }
        });
      }
    });
  }

}
