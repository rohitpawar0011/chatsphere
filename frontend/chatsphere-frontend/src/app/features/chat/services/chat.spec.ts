import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { signal } from '@angular/core';

import { ChatService } from './chat';
import { AuthService, UserResponse } from '../../../core/services/auth';
import { Websocket } from '../../../core/services/websocket';
import { MessageSocketEvent, PresenceEvent, TypingEvent } from '../models/chat.models';
import { environment } from '../../../../environments/environment';

describe('ChatService', () => {
  let service: ChatService;
  let httpMock: HttpTestingController;
  let currentUser: ReturnType<typeof signal<UserResponse | null>>;
  let eventHandler: ((event: MessageSocketEvent) => void) | undefined;
  let presenceHandler: ((event: PresenceEvent) => void) | undefined;
  let typingHandler: ((event: TypingEvent) => void) | undefined;
  let websocketSpy: {
    watchConversationEvents: ReturnType<typeof vi.fn>;
    watchPresence: ReturnType<typeof vi.fn>;
    watchTyping: ReturnType<typeof vi.fn>;
    sendTyping: ReturnType<typeof vi.fn>;
    send: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    currentUser = signal<UserResponse | null>({
      id: 1,
      username: 'alice',
      email: 'alice@example.com',
      displayName: 'Alice',
      profilePicture: null
    });
    eventHandler = undefined;
    presenceHandler = undefined;
    typingHandler = undefined;

    websocketSpy = {
      watchConversationEvents: vi.fn((_dest: string, cb: (event: MessageSocketEvent) => void) => {
        eventHandler = cb;
        return vi.fn();
      }),
      watchPresence: vi.fn((cb: (event: PresenceEvent) => void) => {
        presenceHandler = cb;
        return vi.fn();
      }),
      watchTyping: vi.fn((_convId: string, cb: (event: TypingEvent) => void) => {
        typingHandler = cb;
        return vi.fn();
      }),
      sendTyping: vi.fn(() => true),
      send: vi.fn(() => true)
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { currentUser: currentUser.asReadonly() } },
        { provide: Websocket, useValue: websocketSpy }
      ]
    });

    service = TestBed.inject(ChatService);
    httpMock = TestBed.inject(HttpTestingController);
    TestBed.flushEffects();

    const convReq = httpMock.expectOne(`${environment.apiUrl}/conversations`);
    convReq.flush([
      {
        id: 10,
        name: 'Bob',
        type: 'PRIVATE',
        createdById: 1,
        memberIds: [1, 2],
        profilePicture: null,
        createdAt: '2026-01-01T10:00:00',
        updatedAt: '2026-01-01T10:00:00'
      }
    ]);
    TestBed.flushEffects();

    const msgReq = httpMock.expectOne(
      `${environment.apiUrl}/messages/conversation/10?page=0&size=20`
    );
    msgReq.flush({
      content: [
        {
          id: 100,
          content: 'Hello Bob',
          senderId: 1,
          senderName: 'Alice',
          senderProfilePicture: null,
          conversationId: 10,
          createdAt: '2026-01-01T10:00:00',
          updatedAt: '2026-01-01T10:00:00',
          edited: false,
          deleted: false,
          status: 'sent'
        }
      ],
      totalElements: 1,
      totalPages: 1,
      number: 0,
      size: 20,
      first: true,
      last: true
    });
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should load conversations and select the first by default', () => {
    expect(service.conversations().length).toBe(1);
    expect(service.selectedConversation()?.name).toBe('Bob');
    expect(service.selectedConversation()?.messages.length).toBe(1);
  });

  it('should handle MESSAGE_UPDATED and MESSAGE_DELETED socket events', () => {
    expect(eventHandler).toBeDefined();

    eventHandler!({
      type: 'MESSAGE_UPDATED',
      message: {
        id: 100,
        content: 'Hello Bob (edited)',
        senderId: 1,
        senderName: 'Alice',
        senderProfilePicture: null,
        conversationId: 10,
        createdAt: '2026-01-01T10:00:00',
        updatedAt: '2026-01-01T10:05:00',
        edited: true,
        deleted: false,
        status: 'sent'
      }
    });

    expect(service.selectedConversation()?.messages[0].content).toBe('Hello Bob (edited)');
    expect(service.selectedConversation()?.messages[0].edited).toBe(true);

    eventHandler!({
      type: 'MESSAGE_DELETED',
      message: {
        id: 100,
        content: '',
        senderId: 1,
        senderName: 'Alice',
        senderProfilePicture: null,
        conversationId: 10,
        createdAt: '2026-01-01T10:00:00',
        updatedAt: '2026-01-01T10:06:00',
        edited: false,
        deleted: true,
        status: 'sent'
      }
    });

    expect(service.selectedConversation()?.messages.length).toBe(0);
    expect(service.selectedConversation()?.lastMessage).toBe('');
  });

  it('should upgrade receipt status without downgrading', () => {
    eventHandler!({
      type: 'MESSAGE_DELIVERED',
      receipt: {
        messageId: 100,
        conversationId: 10,
        recipientId: 2,
        status: 'delivered',
        deliveredAt: '2026-01-01T10:01:00',
        readAt: null
      }
    });
    expect(service.selectedConversation()?.messages[0].status).toBe('delivered');

    eventHandler!({
      type: 'MESSAGE_READ',
      receipt: {
        messageId: 100,
        conversationId: 10,
        recipientId: 2,
        status: 'read',
        deliveredAt: '2026-01-01T10:01:00',
        readAt: '2026-01-01T10:02:00'
      }
    });
    expect(service.selectedConversation()?.messages[0].status).toBe('read');

    eventHandler!({
      type: 'MESSAGE_DELIVERED',
      receipt: {
        messageId: 100,
        conversationId: 10,
        recipientId: 2,
        status: 'delivered',
        deliveredAt: '2026-01-01T10:01:00',
        readAt: null
      }
    });
    expect(service.selectedConversation()?.messages[0].status).toBe('read');
  });

  it('should acknowledge incoming messages from other users as read once', () => {
    eventHandler!({
      type: 'MESSAGE_CREATED',
      message: {
        id: 200,
        content: 'Hi Alice',
        senderId: 2,
        senderName: 'Bob',
        senderProfilePicture: null,
        conversationId: 10,
        createdAt: '2026-01-01T10:10:00',
        updatedAt: '2026-01-01T10:10:00',
        edited: false,
        deleted: false,
        status: 'sent'
      }
    });

    // Duplicate delivery should not send another read ack.
    eventHandler!({
      type: 'MESSAGE_CREATED',
      message: {
        id: 200,
        content: 'Hi Alice',
        senderId: 2,
        senderName: 'Bob',
        senderProfilePicture: null,
        conversationId: 10,
        createdAt: '2026-01-01T10:10:00',
        updatedAt: '2026-01-01T10:10:00',
        edited: false,
        deleted: false,
        status: 'sent'
      }
    });

    expect(websocketSpy.send).toHaveBeenCalledTimes(1);
    expect(websocketSpy.send).toHaveBeenCalledWith('/app/messages/200/read', {});
    expect(service.selectedConversation()?.messages.length).toBe(2);
  });

  it('should search users and skip backend call for blank queries', () => {
    let blankResult: unknown[] | undefined;
    service.searchUsers('   ').subscribe(res => (blankResult = res));
    expect(blankResult).toEqual([]);

    let results: Array<{ id: number; username: string; displayName: string; profilePicture: string | null }> = [];
    service.searchUsers('carol').subscribe(res => (results = res));

    const req = httpMock.expectOne(`${environment.apiUrl}/users/search?q=carol`);
    expect(req.request.method).toBe('GET');
    req.flush([
      { id: 3, username: 'carol', displayName: 'Carol Lee', profilePicture: null }
    ]);

    expect(results.length).toBe(1);
    expect(results[0].username).toBe('carol');
  });

  it('should start a new private conversation without duplicating existing ones', () => {
    // Reopening existing conversation 10 should not duplicate it or drop messages.
    service.startPrivateConversation(2).subscribe();
    const existingReq = httpMock.expectOne(`${environment.apiUrl}/conversations/private`);
    expect(existingReq.request.method).toBe('POST');
    expect(existingReq.request.body).toEqual({ recipientUserId: 2 });
    existingReq.flush({
      id: 10,
      name: 'Bob',
      type: 'PRIVATE',
      createdById: 1,
      memberIds: [1, 2],
      profilePicture: null,
      createdAt: '2026-01-01T10:00:00',
      updatedAt: '2026-01-01T10:00:00'
    });

    expect(service.conversations().length).toBe(1);
    expect(service.selectedConversation()?.messages.length).toBe(1);

    // Starting a brand-new conversation 20 should prepend and select it.
    service.startPrivateConversation(3).subscribe();
    const newReq = httpMock.expectOne(`${environment.apiUrl}/conversations/private`);
    expect(newReq.request.body).toEqual({ recipientUserId: 3 });
    newReq.flush({
      id: 20,
      name: 'Carol Lee',
      type: 'PRIVATE',
      createdById: 1,
      memberIds: [1, 3],
      profilePicture: null,
      createdAt: '2026-01-01T11:00:00',
      updatedAt: '2026-01-01T11:00:00'
    });
    TestBed.flushEffects();

    const newMsgReq = httpMock.expectOne(
      `${environment.apiUrl}/messages/conversation/20?page=0&size=20`
    );
    newMsgReq.flush({
      content: [],
      totalElements: 0,
      totalPages: 0,
      number: 0,
      size: 20,
      first: true,
      last: true
    });

    expect(service.conversations().length).toBe(2);
    expect(service.conversations()[0].id).toBe('20');
    expect(service.selectedConversationId()).toBe('20');
  });

  it('should add, update, filter, and remove group conversations', () => {
    const groupDetails = {
      id: 30,
      name: 'Alpha Squad',
      type: 'GROUP' as const,
      createdById: 1,
      memberCount: 2,
      members: [
        {
          userId: 1,
          username: 'alice',
          displayName: 'Alice',
          profilePicture: null,
          role: 'ADMIN' as const,
          joinedAt: '2026-01-01T12:00:00'
        },
        {
          userId: 2,
          username: 'bob',
          displayName: 'Bob',
          profilePicture: null,
          role: 'MEMBER' as const,
          joinedAt: '2026-01-01T12:00:00'
        }
      ],
      createdAt: '2026-01-01T12:00:00',
      updatedAt: '2026-01-01T12:00:00'
    };

    service.addOrUpdateGroupConversation(groupDetails, true);
    TestBed.flushEffects();

    const msgReq = httpMock.expectOne(
      `${environment.apiUrl}/messages/conversation/30?page=0&size=20`
    );
    msgReq.flush({
      content: [],
      totalElements: 0,
      totalPages: 0,
      number: 0,
      size: 20,
      first: true,
      last: true
    });

    expect(service.groupConversations().length).toBe(1);
    expect(service.selectedConversation()?.name).toBe('Alpha Squad');

    service.addOrUpdateGroupConversation({ ...groupDetails, name: 'Beta Squad' });
    expect(service.selectedConversation()?.name).toBe('Beta Squad');

    service.removeConversation('30');
    expect(service.groupConversations().length).toBe(0);
    expect(service.selectedConversationId()).toBeNull();
  });

  it('should update onlineUsers and private conversation presence on presence events', () => {
    expect(presenceHandler).toBeDefined();

    presenceHandler!({
      userId: 2,
      online: true,
      lastSeenAt: null
    });

    expect(service.onlineUsers()[2]?.online).toBe(true);
    expect(service.selectedConversation()?.online).toBe(true);
    expect(service.selectedConversation()?.lastSeenAt).toBeNull();

    const lastSeen = '2026-01-01T12:30:00';
    presenceHandler!({
      userId: 2,
      online: false,
      lastSeenAt: lastSeen
    });

    expect(service.onlineUsers()[2]?.online).toBe(false);
    expect(service.selectedConversation()?.online).toBe(false);
    expect(service.selectedConversation()?.lastSeenAt).toBe(lastSeen);
  });

  it('should show typing indicator, ignore self, and auto-clear stale typing state', () => {
    vi.useFakeTimers();
    try {
      expect(typingHandler).toBeDefined();

      // Self typing should be ignored
      typingHandler!({
        conversationId: 10,
        userId: 1,
        displayName: 'Alice',
        isTyping: true
      });
      expect(service.getTypingLabel('10')).toBe('');

      // Other participant typing
      typingHandler!({
        conversationId: 10,
        userId: 2,
        displayName: 'Bob',
        isTyping: true
      });
      expect(service.getTypingLabel('10')).toBe('Bob is typing...');

      // Auto-clear after timeout
      vi.advanceTimersByTime(3600);
      expect(service.getTypingLabel('10')).toBe('');

      // Explicit stop-typing clears immediately
      typingHandler!({
        conversationId: 10,
        userId: 2,
        displayName: 'Bob',
        isTyping: true
      });
      expect(service.getTypingLabel('10')).toBe('Bob is typing...');
      typingHandler!({
        conversationId: 10,
        userId: 2,
        displayName: 'Bob',
        isTyping: false
      });
      expect(service.getTypingLabel('10')).toBe('');
    } finally {
      vi.useRealTimers();
    }
  });

  it('should upload an attachment message and download an attachment blob', () => {
    const file = new File(['hello'], 'notes.txt', { type: 'text/plain' });

    service.uploadAttachment('10', file, 'See attached').subscribe();
    const uploadReq = httpMock.expectOne(`${environment.apiUrl}/messages/attachments`);
    expect(uploadReq.request.method).toBe('POST');
    expect(uploadReq.request.body instanceof FormData).toBe(true);
    uploadReq.flush({
      id: 300,
      content: 'See attached',
      senderId: 1,
      senderName: 'Alice',
      senderProfilePicture: null,
      conversationId: 10,
      createdAt: '2026-01-01T12:00:00',
      updatedAt: '2026-01-01T12:00:00',
      edited: false,
      deleted: false,
      status: 'sent',
      attachments: [
        {
          id: 55,
          originalFileName: 'notes.txt',
          contentType: 'text/plain',
          fileSize: 5,
          url: '/api/attachments/55/download',
          createdAt: '2026-01-01T12:00:00'
        }
      ]
    });

    const added = service.selectedConversation()?.messages.find(m => m.id === '300');
    expect(added?.attachments?.length).toBe(1);
    expect(added?.attachments?.[0].originalFileName).toBe('notes.txt');

    let blobResult: Blob | undefined;
    service.downloadAttachmentBlob(55).subscribe(blob => (blobResult = blob));
    const dlReq = httpMock.expectOne(`${environment.apiUrl}/attachments/55/download`);
    expect(dlReq.request.method).toBe('GET');
    expect(dlReq.request.responseType).toBe('blob');
    dlReq.flush(new Blob(['hello'], { type: 'text/plain' }));
    expect(blobResult).toBeDefined();
  });
});
