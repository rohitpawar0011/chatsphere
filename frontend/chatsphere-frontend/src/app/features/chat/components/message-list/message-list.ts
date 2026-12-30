import {
  Component,
  OnDestroy,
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
  LucideX,
  LucideFileText,
  LucideDownload
} from '@lucide/angular';

import { RelativeTimePipe } from '../../../../shared/pipes/relative-time-pipe';
import { ConfirmationDialog } from '../../../../shared/components/confirmation-dialog/confirmation-dialog';
import { Message, MessageAttachment } from '../../models/chat.models';
import { ChatService } from '../../services/chat';
import { formatFileSize } from '../message-input/message-input';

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
    LucideX,
    LucideFileText,
    LucideDownload
  ],
  templateUrl: './message-list.html',
  styleUrl: './message-list.css'
})
export class MessageList implements OnDestroy {

  protected readonly chatService = inject(ChatService);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);

  protected readonly editingMessageId = signal<string | null>(null);
  protected readonly editDraft = signal('');
  protected readonly isSavingEdit = signal(false);
  protected readonly editError = signal('');

  protected readonly attachmentUrls = signal<Record<number, string>>({});
  protected readonly lightboxAttachment = signal<MessageAttachment | null>(null);
  protected readonly downloadingId = signal<number | null>(null);

  private readonly requestedAttachmentIds = new Set<number>();

  @ViewChild('messageContainer')
  private messageContainer?: ElementRef<HTMLDivElement>;

  private lastConversationId: string | null = null;
  private lastMessageCount = 0;

  constructor() {

    effect(() => {
      const conversation = this.chatService.selectedConversation();
      const conversationId = conversation?.id ?? null;
      const messages = conversation?.messages ?? [];
      const messageCount = messages.length;

      // Lazily fetch authorized blobs for any image attachments.
      messages.forEach(message => {
        message.attachments?.forEach(attachment => {
          if (this.isImageAttachment(attachment)) {
            this.ensureImageLoaded(attachment);
          }
        });
      });

      // Cancel active edit when switching conversations.
      if (conversationId !== this.lastConversationId) {
        this.cancelEdit();
        this.closeLightbox();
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

  ngOnDestroy(): void {
    const urls = this.attachmentUrls();
    Object.values(urls).forEach(url => {
      if (typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(url);
      }
    });
  }

  isImageAttachment(attachment: MessageAttachment): boolean {
    return attachment.contentType.toLowerCase().startsWith('image/');
  }

  formatSize(bytes: number): string {
    return formatFileSize(bytes);
  }

  openLightbox(attachment: MessageAttachment): void {
    if (!this.attachmentUrls()[attachment.id]) {
      this.ensureImageLoaded(attachment);
    }
    this.lightboxAttachment.set(attachment);
  }

  closeLightbox(): void {
    this.lightboxAttachment.set(null);
  }

  onLightboxKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeLightbox();
    }
  }

  downloadAttachment(attachment: MessageAttachment): void {
    if (this.downloadingId() !== null) {
      return;
    }

    this.downloadingId.set(attachment.id);

    this.chatService.downloadAttachmentBlob(attachment.id).subscribe({
      next: (blob) => {
        this.downloadingId.set(null);
        if (typeof URL.createObjectURL !== 'function') {
          return;
        }
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = attachment.originalFileName;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: (err) => {
        this.downloadingId.set(null);
        console.error('Failed to download attachment:', err);
      }
    });
  }

  private ensureImageLoaded(attachment: MessageAttachment): void {
    if (this.requestedAttachmentIds.has(attachment.id)) {
      return;
    }
    this.requestedAttachmentIds.add(attachment.id);

    this.chatService.downloadAttachmentBlob(attachment.id).subscribe({
      next: (blob) => {
        if (typeof URL.createObjectURL !== 'function') {
          return;
        }
        const objectUrl = URL.createObjectURL(blob);
        this.attachmentUrls.update(map => ({
          ...map,
          [attachment.id]: objectUrl
        }));
      },
      error: (err) => {
        this.requestedAttachmentIds.delete(attachment.id);
        console.error('Failed to load image attachment:', err);
      }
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
