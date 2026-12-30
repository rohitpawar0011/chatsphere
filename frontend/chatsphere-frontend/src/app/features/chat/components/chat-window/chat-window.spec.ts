import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { AuthService } from '../../../../core/services/auth';
import { GroupService } from '../../../groups/services/group.service';
import { Conversation } from '../../models/chat.models';
import { ChatService } from '../../services/chat';
import { ChatWindow } from './chat-window';

describe('ChatWindow', () => {
  let component: ChatWindow;
  let fixture: ComponentFixture<ChatWindow>;
  let selectedConversation: ReturnType<typeof signal<Conversation | null>>;
  let typingLabel = signal('');

  beforeEach(async () => {
    selectedConversation = signal<Conversation | null>({
      id: '10',
      name: 'Bob',
      initials: 'B',
      online: false,
      lastMessage: '',
      updatedAt: new Date(),
      unreadCount: 0,
      messages: [],
      type: 'PRIVATE',
      memberIds: [1, 2],
      profilePicture: null
    });

    await TestBed.configureTestingModule({
      imports: [ChatWindow],
      providers: [
        {
          provide: ChatService,
          useValue: {
            selectedConversation: selectedConversation.asReadonly(),
            selectedConversationId: signal<string | null>('10').asReadonly(),
            clearSelectedConversation: vi.fn(),
            searchUsers: vi.fn(() => of([])),
            addOrUpdateGroupConversation: vi.fn(),
            removeConversation: vi.fn(),
            sendMessage: vi.fn(() => true),
            sendTyping: vi.fn(() => true),
            getTypingLabel: vi.fn(() => typingLabel()),
            uploadAttachment: vi.fn(() => of({})),
            downloadAttachmentBlob: vi.fn(() => of(new Blob())),
            editMessage: vi.fn(() => of({})),
            deleteMessage: vi.fn(() => of(undefined))
          }
        },
        {
          provide: GroupService,
          useValue: {
            getGroupDetails: vi.fn(() =>
              of({
                id: 20,
                name: 'Team',
                type: 'GROUP',
                createdById: 1,
                memberCount: 2,
                members: [],
                createdAt: '2026-01-01T10:00:00',
                updatedAt: '2026-01-01T10:00:00'
              })
            )
          }
        },
        {
          provide: AuthService,
          useValue: {
            currentUser: signal({
              id: 1,
              username: 'alice',
              email: 'alice@example.com',
              displayName: 'Alice',
              profilePicture: null
            }).asReadonly()
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ChatWindow);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should hide group details button for private conversations and show it for groups', () => {
    expect(
      fixture.nativeElement.querySelector('button[aria-label="Open group details"]')
    ).toBeNull();

    selectedConversation.set({
      id: '20',
      name: 'Team',
      initials: 'T',
      online: false,
      lastMessage: '',
      updatedAt: new Date(),
      unreadCount: 0,
      messages: [],
      type: 'GROUP',
      memberIds: [1, 2],
      profilePicture: null
    });
    fixture.detectChanges();

    const toggleBtn = fixture.nativeElement.querySelector(
      'button[aria-label="Open group details"]'
    ) as HTMLButtonElement | null;
    expect(toggleBtn).toBeTruthy();

    toggleBtn!.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-group-details-panel')).toBeTruthy();
  });

  it('should display online status, last seen, and typing indicator', () => {
    selectedConversation.set({
      id: '10',
      name: 'Bob',
      initials: 'B',
      online: true,
      lastSeenAt: null,
      lastMessage: '',
      updatedAt: new Date(),
      unreadCount: 0,
      messages: [],
      type: 'PRIVATE',
      memberIds: [1, 2],
      profilePicture: null
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Online');

    selectedConversation.set({
      id: '10',
      name: 'Bob',
      initials: 'B',
      online: false,
      lastSeenAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
      lastMessage: '',
      updatedAt: new Date(),
      unreadCount: 0,
      messages: [],
      type: 'PRIVATE',
      memberIds: [1, 2],
      profilePicture: null
    });
    typingLabel.set('Bob is typing...');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Last seen');
    expect(fixture.nativeElement.textContent).toContain('Bob is typing...');
  });
});
