import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { ChatService } from '../../services/chat';
import { MessageInput } from './message-input';

describe('MessageInput', () => {
  let component: MessageInput;
  let fixture: ComponentFixture<MessageInput>;
  let chatServiceSpy: {
    selectedConversationId: ReturnType<typeof signal<string | null>>;
    sendMessage: ReturnType<typeof vi.fn>;
    sendTyping: ReturnType<typeof vi.fn>;
    uploadAttachment: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    vi.useFakeTimers();

    chatServiceSpy = {
      selectedConversationId: signal<string | null>('10'),
      sendMessage: vi.fn(() => true),
      sendTyping: vi.fn(() => true),
      uploadAttachment: vi.fn(() => of({ id: 200 }))
    };

    await TestBed.configureTestingModule({
      imports: [MessageInput],
      providers: [{ provide: ChatService, useValue: chatServiceSpy }]
    }).compileComponents();

    fixture = TestBed.createComponent(MessageInput);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should emit typing true on input and false after idle debounce', () => {
    component.onMessageChange('H');
    component.onMessageChange('He');
    expect(chatServiceSpy.sendTyping).toHaveBeenCalledTimes(1);
    expect(chatServiceSpy.sendTyping).toHaveBeenCalledWith(true);

    vi.advanceTimersByTime(2000);
    expect(chatServiceSpy.sendTyping).toHaveBeenCalledTimes(2);
    expect(chatServiceSpy.sendTyping).toHaveBeenLastCalledWith(false);
  });

  it('should emit typing false immediately when sending a message', () => {
    component.onMessageChange('Hello');
    component.sendMessage();

    expect(chatServiceSpy.sendMessage).toHaveBeenCalledWith('Hello');
    expect(chatServiceSpy.sendTyping).toHaveBeenLastCalledWith(false);
  });

  it('should validate unsupported attachment file type', () => {
    const input = document.createElement('input');
    input.type = 'file';
    const badFile = new File(['x'], 'malware.exe', { type: 'application/x-msdownload' });
    Object.defineProperty(input, 'files', { value: [badFile] });

    component.onFileSelected({ target: input } as unknown as Event);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Unsupported file type');
    expect(chatServiceSpy.uploadAttachment).not.toHaveBeenCalled();
  });

  it('should preview selected document, allow removal, and upload without text', () => {
    const input = document.createElement('input');
    input.type = 'file';
    const pdfFile = new File(['pdf-bytes'], 'report.pdf', { type: 'application/pdf' });
    Object.defineProperty(input, 'files', { value: [pdfFile] });

    component.onFileSelected({ target: input } as unknown as Event);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('report.pdf');

    component.sendMessage();
    expect(chatServiceSpy.uploadAttachment).toHaveBeenCalledWith('10', pdfFile, '');
    expect(component['selectedFile']()).toBeNull();
  });
});
