import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ChatService } from '../../services/chat';
import { MessageInput } from './message-input';

describe('MessageInput', () => {
  let component: MessageInput;
  let fixture: ComponentFixture<MessageInput>;
  let chatServiceSpy: {
    sendMessage: ReturnType<typeof vi.fn>;
    sendTyping: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    vi.useFakeTimers();

    chatServiceSpy = {
      sendMessage: vi.fn(() => true),
      sendTyping: vi.fn(() => true)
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
});
