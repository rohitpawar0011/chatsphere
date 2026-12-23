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
import { MessageSocketEvent } from '../models/chat.models';
import { environment } from '../../../../environments/environment';

describe('ChatService', () => {
  let service: ChatService;
  let httpMock: HttpTestingController;
  let currentUser: ReturnType<typeof signal<UserResponse | null>>;
  let eventHandler: ((event: MessageSocketEvent) => void) | undefined;
  let websocketSpy: {
    watchConversationEvents: ReturnType<typeof vi.fn>;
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

    websocketSpy = {
      watchConversationEvents: vi.fn((_dest: string, cb: (event: MessageSocketEvent) => void) => {
        eventHandler = cb;
        return vi.fn();
      }),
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
});
