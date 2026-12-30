import {
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  computed,
  inject,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  LucideFileText,
  LucidePaperclip,
  LucideSend,
  LucideX
} from '@lucide/angular';

import { ChatService } from '../../services/chat';

export const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/pdf',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/zip',
  'application/x-zip-compressed'
];

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb.toFixed(1)} KB`;
  }
  return `${(kb / 1024).toFixed(1)} MB`;
}

@Component({
  selector: 'app-message-input',
  standalone: true,
  imports: [
    FormsModule,
    LucideFileText,
    LucidePaperclip,
    LucideSend,
    LucideX
  ],
  templateUrl: './message-input.html',
  styleUrl: './message-input.css'
})
export class MessageInput implements OnDestroy {

  private readonly chatService = inject(ChatService);

  @ViewChild('fileInput')
  private fileInput?: ElementRef<HTMLInputElement>;

  protected readonly message = signal('');
  protected readonly selectedFile = signal<File | null>(null);
  protected readonly filePreviewUrl = signal<string | null>(null);
  protected readonly attachmentError = signal('');
  protected readonly isUploading = signal(false);

  protected readonly isSelectedImage = computed(() => {
    const file = this.selectedFile();
    return !!file && file.type.toLowerCase().startsWith('image/');
  });

  protected readonly formattedFileSize = computed(() => {
    const file = this.selectedFile();
    return file ? formatFileSize(file.size) : '';
  });

  protected readonly acceptAttribute = ALLOWED_ATTACHMENT_MIME_TYPES.join(',');

  private isCurrentlyTyping = false;
  private stopTypingTimer?: ReturnType<typeof setTimeout>;
  private readonly typingIdleMs = 2000;

  ngOnDestroy(): void {
    this.stopTyping();
    this.revokePreviewUrl();
  }

  openFilePicker(): void {
    if (this.isUploading()) {
      return;
    }
    this.fileInput?.nativeElement.click();
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;

    this.attachmentError.set('');

    if (!file) {
      return;
    }

    if (!ALLOWED_ATTACHMENT_MIME_TYPES.includes(file.type.toLowerCase())) {
      this.attachmentError.set(
        'Unsupported file type. Allowed: images (JPEG, PNG, GIF, WebP) and documents (PDF, TXT, DOC, DOCX, XLS, XLSX, ZIP).'
      );
      input.value = '';
      return;
    }

    if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
      this.attachmentError.set('File size must not exceed 10 MB.');
      input.value = '';
      return;
    }

    this.revokePreviewUrl();
    this.selectedFile.set(file);

    if (file.type.toLowerCase().startsWith('image/') && typeof URL.createObjectURL === 'function') {
      this.filePreviewUrl.set(URL.createObjectURL(file));
    }
  }

  removeSelectedFile(): void {
    this.revokePreviewUrl();
    this.selectedFile.set(null);
    this.attachmentError.set('');
    if (this.fileInput?.nativeElement) {
      this.fileInput.nativeElement.value = '';
    }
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
    const file = this.selectedFile();

    if (this.isUploading() || (!content && !file)) {
      return;
    }

    // Upload attachment (with optional accompanying text)
    if (file) {
      const conversationId = this.chatService.selectedConversationId();
      if (!conversationId) {
        this.attachmentError.set('Select a conversation first.');
        return;
      }

      this.isUploading.set(true);
      this.attachmentError.set('');

      this.chatService.uploadAttachment(conversationId, file, content).subscribe({
        next: () => {
          this.isUploading.set(false);
          this.message.set('');
          this.removeSelectedFile();
          this.stopTyping();
        },
        error: (err) => {
          this.isUploading.set(false);
          this.attachmentError.set(
            err.error?.message || 'Failed to upload attachment. Please try again.'
          );
        }
      });
      return;
    }

    // Publish text message through WebSocket.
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

  private revokePreviewUrl(): void {
    const url = this.filePreviewUrl();
    if (url && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(url);
    }
    this.filePreviewUrl.set(null);
  }
}
