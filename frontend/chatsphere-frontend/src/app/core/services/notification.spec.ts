import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { Notification } from './notification';
import { environment } from '../../../environments/environment';

describe('Notification', () => {
  let service: Notification;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(Notification);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should load persisted notification history from backend', () => {
    service.loadNotifications();

    const req = httpMock.expectOne(`${environment.apiUrl}/notifications`);
    expect(req.request.method).toBe('GET');
    req.flush([
      {
        id: 10,
        type: 'GROUP_INVITE',
        title: 'Added to Core Team',
        message: 'Alice added you.',
        referenceId: 5,
        conversationId: 5,
        messageId: null,
        read: false,
        createdAt: '2026-01-01T10:00:00'
      }
    ]);

    expect(service.notifications().length).toBe(1);
    expect(service.notifications()[0].type).toBe('GROUP_INVITE');
    expect(service.unreadCount()).toBe(1);
  });

  it('should deduplicate incoming notifications by id', () => {
    service.addIncomingNotification({
      id: 42,
      type: 'NEW_MESSAGE',
      title: 'New message from Bob',
      message: 'Hey!',
      conversationId: 10,
      messageId: 99,
      isRead: false,
      createdAt: '2026-01-01T10:00:00'
    });

    service.addIncomingNotification({
      id: 42,
      title: 'New message from Bob',
      message: 'Hey!',
      conversationId: 10,
      messageId: 99,
      isRead: false,
      createdAt: '2026-01-01T10:00:00'
    });

    expect(service.notifications().length).toBe(1);
    expect(service.unreadCount()).toBe(1);
  });

  it('should persist markAsRead and markAllAsRead using PATCH', () => {
    service.addIncomingNotification({
      id: 7,
      title: 'Title',
      message: 'Body',
      read: false,
      createdAt: '2026-01-01T10:00:00'
    });

    service.markAsRead('7');
    expect(service.unreadCount()).toBe(0);

    const readReq = httpMock.expectOne(`${environment.apiUrl}/notifications/7/read`);
    expect(readReq.request.method).toBe('PATCH');
    readReq.flush({
      id: 7,
      title: 'Title',
      message: 'Body',
      conversationId: null,
      messageId: null,
      read: true,
      createdAt: '2026-01-01T10:00:00'
    });

    service.addIncomingNotification({
      id: 8,
      title: 'Another',
      message: 'Body 2',
      read: false,
      createdAt: '2026-01-01T11:00:00'
    });
    expect(service.unreadCount()).toBe(1);

    service.markAllAsRead();
    expect(service.unreadCount()).toBe(0);

    const allReq = httpMock.expectOne(`${environment.apiUrl}/notifications/read-all`);
    expect(allReq.request.method).toBe('PATCH');
    allReq.flush(null);
  });
});
