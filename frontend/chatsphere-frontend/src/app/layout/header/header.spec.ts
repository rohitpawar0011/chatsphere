import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { AuthService } from '../../core/services/auth';
import { AppNotification, Notification } from '../../core/services/notification';
import { ChatService } from '../../features/chat/services/chat';
import { Header } from './header';

describe('Header', () => {
  let component: Header;
  let fixture: ComponentFixture<Header>;
  let notifications: ReturnType<typeof signal<AppNotification[]>>;
  let notificationServiceSpy: {
    notifications: ReturnType<typeof notifications.asReadonly>;
    unreadCount: ReturnType<typeof signal<number>>;
    markAsRead: ReturnType<typeof vi.fn>;
    markAllAsRead: ReturnType<typeof vi.fn>;
    clearAll: ReturnType<typeof vi.fn>;
  };
  let chatServiceSpy: { selectConversation: ReturnType<typeof vi.fn> };
  let router: Router;

  beforeEach(async () => {
    notifications = signal<AppNotification[]>([
      {
        id: '1',
        type: 'NEW_MESSAGE',
        title: 'New message from Bob',
        message: 'Hello!',
        conversationId: 10,
        createdAt: new Date(),
        read: false
      }
    ]);

    notificationServiceSpy = {
      notifications: notifications.asReadonly(),
      unreadCount: signal(1),
      markAsRead: vi.fn(),
      markAllAsRead: vi.fn(),
      clearAll: vi.fn()
    };

    chatServiceSpy = {
      selectConversation: vi.fn()
    };

    await TestBed.configureTestingModule({
      imports: [Header],
      providers: [
        provideRouter([]),
        { provide: Notification, useValue: notificationServiceSpy },
        { provide: ChatService, useValue: chatServiceSpy },
        {
          provide: AuthService,
          useValue: {
            currentUser: signal({
              id: 1,
              username: 'alice',
              email: 'alice@example.com',
              displayName: 'Alice',
              profilePicture: null
            }).asReadonly(),
            logout: vi.fn()
          }
        }
      ]
    }).compileComponents();

    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(Header);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should render unread badge count and user display name', () => {
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('1');
    expect(text).toContain('Alice');
  });

  it('should mark notification read and navigate to chat or contacts on click', () => {
    component.openNotification(notifications()[0]);
    expect(notificationServiceSpy.markAsRead).toHaveBeenCalledWith('1');
    expect(chatServiceSpy.selectConversation).toHaveBeenCalledWith('10');
    expect(router.navigate).toHaveBeenCalledWith(['/chat']);

    component.openNotification({
      id: '2',
      type: 'CONTACT_ADDED',
      title: 'New contact',
      message: 'Carol added you.',
      referenceId: 3,
      createdAt: new Date(),
      read: false
    });
    expect(notificationServiceSpy.markAsRead).toHaveBeenCalledWith('2');
    expect(router.navigate).toHaveBeenCalledWith(['/contacts']);
  });
});
