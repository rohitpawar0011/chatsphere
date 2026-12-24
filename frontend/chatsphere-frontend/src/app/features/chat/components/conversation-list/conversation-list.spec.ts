import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';

import { Conversation } from '../../models/chat.models';
import { ChatService } from '../../services/chat';
import { ConversationList } from './conversation-list';

describe('ConversationList', () => {
  let component: ConversationList;
  let fixture: ComponentFixture<ConversationList>;
  let chatServiceMock: {
    filteredConversations: ReturnType<typeof signal<Conversation[]>>;
    selectedConversationId: ReturnType<typeof signal<string | null>>;
    searchTerm: ReturnType<typeof signal<string>>;
    selectConversation: ReturnType<typeof vi.fn>;
    searchUsers: ReturnType<typeof vi.fn>;
    startPrivateConversation: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    vi.useFakeTimers();

    chatServiceMock = {
      filteredConversations: signal<Conversation[]>([]),
      selectedConversationId: signal<string | null>(null),
      searchTerm: signal(''),
      selectConversation: vi.fn(),
      searchUsers: vi.fn(() => of([
        { id: 3, username: 'carol', displayName: 'Carol Lee', profilePicture: null }
      ])),
      startPrivateConversation: vi.fn(() => of({
        id: '20',
        name: 'Carol Lee',
        initials: 'CL',
        online: false,
        lastMessage: '',
        updatedAt: new Date(),
        unreadCount: 0,
        messages: []
      }))
    };

    await TestBed.configureTestingModule({
      imports: [ConversationList],
      providers: [{ provide: ChatService, useValue: chatServiceMock }]
    }).compileComponents();

    fixture = TestBed.createComponent(ConversationList);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should debounce user search and start private conversation on click', () => {
    component.toggleNewChat();
    component.onUserQueryChange('ca');
    component.onUserQueryChange('carol');

    expect(chatServiceMock.searchUsers).not.toHaveBeenCalled();

    vi.advanceTimersByTime(300);
    fixture.detectChanges();

    expect(chatServiceMock.searchUsers).toHaveBeenCalledTimes(1);
    expect(chatServiceMock.searchUsers).toHaveBeenCalledWith('carol');

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Carol Lee');
    expect(el.textContent).toContain('@carol');

    component.startChat({
      id: 3,
      username: 'carol',
      displayName: 'Carol Lee',
      profilePicture: null
    });

    expect(chatServiceMock.startPrivateConversation).toHaveBeenCalledWith(3);
    expect((component as unknown as { isNewChatOpen: () => boolean }).isNewChatOpen()).toBe(false);
  });

  it('should show empty state when no users match', () => {
    chatServiceMock.searchUsers.mockReturnValue(of([]));

    component.toggleNewChat();
    component.onUserQueryChange('nobody');
    vi.advanceTimersByTime(300);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No users found');
  });

  it('should show error state when user search fails', () => {
    chatServiceMock.searchUsers.mockReturnValue(throwError(() => new Error('boom')));

    component.toggleNewChat();
    component.onUserQueryChange('err');
    vi.advanceTimersByTime(300);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Unable to search users. Please try again.'
    );
  });
});
