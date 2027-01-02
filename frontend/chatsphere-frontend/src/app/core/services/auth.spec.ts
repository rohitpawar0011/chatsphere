import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { AuthService } from './auth';
import { Websocket } from './websocket';
import { Notification } from './notification';
import { environment } from '../../../environments/environment';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  let websocketSpy: {
    connect: ReturnType<typeof vi.fn>;
    watchNotifications: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
  };
  let notificationSpy: {
    loadNotifications: ReturnType<typeof vi.fn>;
    reset: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    localStorage.clear();

    websocketSpy = {
      connect: vi.fn(),
      watchNotifications: vi.fn(() => vi.fn()),
      disconnect: vi.fn()
    };

    notificationSpy = {
      loadNotifications: vi.fn(),
      reset: vi.fn()
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Websocket, useValue: websocketSpy },
        { provide: Notification, useValue: notificationSpy }
      ]
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should update profile, refresh token, and reconnect websocket when email changes', () => {
    service.login('old@example.com', 'password123').subscribe();

    const loginReq = httpMock.expectOne(`${environment.apiUrl}/auth/login`);
    loginReq.flush({
      token: 'old-token',
      user: {
        id: 1,
        username: 'alice',
        email: 'old@example.com',
        displayName: 'Alice',
        profilePicture: null
      }
    });

    expect(websocketSpy.connect).toHaveBeenCalledWith('old-token');
    expect(notificationSpy.loadNotifications).toHaveBeenCalledTimes(1);

    service.updateProfile({
      username: 'alice_new',
      email: 'new@example.com',
      displayName: 'Alice New',
      profilePicture: 'https://example.com/a.png'
    }).subscribe();

    const updateReq = httpMock.expectOne(`${environment.apiUrl}/users/me`);
    expect(updateReq.request.method).toBe('PUT');
    updateReq.flush({
      token: 'new-token',
      user: {
        id: 1,
        username: 'alice_new',
        email: 'new@example.com',
        displayName: 'Alice New',
        profilePicture: 'https://example.com/a.png'
      }
    });

    expect(localStorage.getItem('token')).toBe('new-token');
    expect(service.currentUser()?.displayName).toBe('Alice New');
    expect(service.currentUser()?.email).toBe('new@example.com');
    expect(websocketSpy.connect).toHaveBeenCalledWith('new-token');
  });

  it('should clear session and reset notifications on logout', () => {
    localStorage.setItem('token', 'tok');
    service.logout();

    expect(localStorage.getItem('token')).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
    expect(service.currentUser()).toBeNull();
    expect(websocketSpy.disconnect).toHaveBeenCalled();
    expect(notificationSpy.reset).toHaveBeenCalled();
  });

  it('should restore session on initializeAuth when token is valid and logout when invalid', () => {
    // No token -> skips network call
    let done = false;
    service.initializeAuth().subscribe(() => (done = true));
    expect(done).toBe(true);

    // Valid token -> fetches /users/me and connects websocket
    localStorage.setItem('token', 'saved-jwt');
    service.initializeAuth().subscribe();
    const meReq = httpMock.expectOne(`${environment.apiUrl}/users/me`);
    expect(meReq.request.method).toBe('GET');
    meReq.flush({
      id: 1,
      username: 'alice',
      email: 'alice@example.com',
      displayName: 'Alice',
      profilePicture: null
    });
    expect(service.isAuthenticated()).toBe(true);
    expect(service.currentUser()?.username).toBe('alice');
    expect(websocketSpy.connect).toHaveBeenCalledWith('saved-jwt');

    // Invalid token -> clears session
    service.initializeAuth().subscribe();
    const failReq = httpMock.expectOne(`${environment.apiUrl}/users/me`);
    failReq.flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(service.isAuthenticated()).toBe(false);
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('should update live user signal via setCurrentUser', () => {
    service.setCurrentUser({
      id: 2,
      username: 'bob',
      email: 'bob@example.com',
      displayName: 'Bob',
      profilePicture: '/uploads/avatars/bob.png'
    });
    expect(service.isAuthenticated()).toBe(true);
    expect(service.currentUser()?.displayName).toBe('Bob');
  });
});
