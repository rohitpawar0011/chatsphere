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

  it('should deduplicate incoming notifications by id', () => {
    service.addIncomingNotification({
      id: 42,
      title: 'New message from Bob',
      message: 'Hey!',
      conversationId: 10,
      messageId: 99,
      read: false,
      createdAt: '2026-01-01T10:00:00'
    });

    service.addIncomingNotification({
      id: 42,
      title: 'New message from Bob',
      message: 'Hey!',
      conversationId: 10,
      messageId: 99,
      read: false,
      createdAt: '2026-01-01T10:00:00'
    });

    expect(service.notifications().length).toBe(1);
    expect(service.unreadCount()).toBe(1);
  });

  it('should persist markAsRead for backend notifications', () => {
    service.addIncomingNotification({
      id: 7,
      title: 'Title',
      message: 'Body',
      read: false,
      createdAt: '2026-01-01T10:00:00'
    });

    service.markAsRead('7');
    expect(service.unreadCount()).toBe(0);

    const req = httpMock.expectOne(`${environment.apiUrl}/notifications/7/read`);
    expect(req.request.method).toBe('PUT');
    req.flush({
      id: 7,
      title: 'Title',
      message: 'Body',
      conversationId: null,
      messageId: null,
      read: true,
      createdAt: '2026-01-01T10:00:00'
    });
  });
});
