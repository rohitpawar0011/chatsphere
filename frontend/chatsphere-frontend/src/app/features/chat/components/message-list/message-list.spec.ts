import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { Conversation } from '../../models/chat.models';
import { ChatService } from '../../services/chat';
import { MessageList } from './message-list';

describe('MessageList', () => {
  let component: MessageList;
  let fixture: ComponentFixture<MessageList>;
  let selectedConversation: ReturnType<typeof signal<Conversation | null>>;
  let chatServiceSpy: {
    selectedConversation: ReturnType<typeof selectedConversation.asReadonly>;
    editMessage: ReturnType<typeof vi.fn>;
    deleteMessage: ReturnType<typeof vi.fn>;
    downloadAttachmentBlob: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    selectedConversation = signal<Conversation | null>({
      id: '10',
      name: 'Bob',
      initials: 'B',
      online: false,
      lastMessage: '',
      updatedAt: new Date(),
      unreadCount: 0,
      messages: [
        {
          id: '1',
          content: 'Check this document',
          sender: 'other',
          createdAt: new Date(),
          status: 'read',
          attachments: [
            {
              id: 77,
              originalFileName: 'report.pdf',
              contentType: 'application/pdf',
              fileSize: 2048,
              url: '/api/attachments/77/download',
              createdAt: new Date().toISOString()
            }
          ]
        }
      ]
    });

    chatServiceSpy = {
      selectedConversation: selectedConversation.asReadonly(),
      editMessage: vi.fn(() => of({})),
      deleteMessage: vi.fn(() => of(undefined)),
      downloadAttachmentBlob: vi.fn(() => of(new Blob(['pdf'], { type: 'application/pdf' })))
    };

    await TestBed.configureTestingModule({
      imports: [MessageList],
      providers: [{ provide: ChatService, useValue: chatServiceSpy }]
    }).compileComponents();

    fixture = TestBed.createComponent(MessageList);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should render downloadable document cards and trigger download', () => {
    expect(component).toBeTruthy();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('report.pdf');
    expect(text).toContain('2.0 KB');

    const downloadBtn = fixture.nativeElement.querySelector(
      'button[aria-label="Download report.pdf"]'
    ) as HTMLButtonElement;
    expect(downloadBtn).toBeTruthy();

    downloadBtn.click();
    expect(chatServiceSpy.downloadAttachmentBlob).toHaveBeenCalledWith(77);
  });

  it('should open and close lightbox preview for image attachments', () => {
    const imgAttachment = {
      id: 88,
      originalFileName: 'photo.png',
      contentType: 'image/png',
      fileSize: 1024,
      url: '/api/attachments/88/download',
      createdAt: new Date().toISOString()
    };

    component.openLightbox(imgAttachment);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('photo.png');

    component.closeLightbox();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });
});
