
import { Injectable, inject, signal } from '@angular/core';
import {
  Observable,
  switchMap,
  tap,
  catchError,
  map,
  of
} from 'rxjs';

import { Api } from './api';
import { Notification as NotificationService } from './notification';
import { Websocket } from './websocket';

export interface UserResponse {
  id: number;
  username: string;
  email: string;
  displayName: string;
  profilePicture: string | null;
}

export interface LoginResponse {
  token: string;
  user: UserResponse;
}

export interface UpdateProfileRequest {
  username?: string;
  email?: string;
  displayName?: string;
  profilePicture?: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private readonly api = inject(Api);
  private readonly websocket = inject(Websocket);
  private readonly notificationService = inject(NotificationService);

  private readonly _isAuthenticated = signal(false);
  readonly isAuthenticated = this._isAuthenticated.asReadonly();

  private readonly _currentUser = signal<UserResponse | null>(null);
  readonly currentUser = this._currentUser.asReadonly();

  private stopWatchingNotifications?: () => void;

  // Login
  login(email: string, password: string): Observable<LoginResponse> {

    return this.api.post<LoginResponse>('auth/login', {
      email,
      password
    }).pipe(
      tap(response => {
        localStorage.setItem('token', response.token);
        this._isAuthenticated.set(true);
        this._currentUser.set(response.user);

        this.startRealtimeSession();
      })
    );
  }

  // Register
  register(
    username: string,
    email: string,
    password: string,
    displayName: string
  ): Observable<LoginResponse> {

    return this.api.post<UserResponse>('auth/register', {
      username,
      email,
      password,
      displayName
    }).pipe(
      switchMap(() => this.login(email, password))
    );
  }

  // Update authenticated user's profile and refresh JWT session token.
  updateProfile(request: UpdateProfileRequest): Observable<LoginResponse> {

    const previousEmail = this._currentUser()?.email;

    return this.api.put<LoginResponse>('users/me', request).pipe(
      tap(response => {
        localStorage.setItem('token', response.token);
        this._currentUser.set(response.user);
        this._isAuthenticated.set(true);

        if (previousEmail !== response.user.email) {
          this.websocket.connect(response.token);
        }
      })
    );
  }

  // Update the live current user signal without altering the auth session.
  setCurrentUser(user: UserResponse): void {
    this._currentUser.set(user);
    this._isAuthenticated.set(true);
  }

  // Get JWT token
  getToken(): string | null {
    return localStorage.getItem('token');
  }

  // Connect WebSocket and subscribe to user notifications.
  private startRealtimeSession(): void {
    const token = this.getToken();

    if (!token) {
      return;
    }

    this.websocket.connect(token);

    this.stopWatchingNotifications?.();
    this.stopWatchingNotifications = this.websocket.watchNotifications(
      '/user/queue/notifications'
    );

    this.notificationService.loadNotifications();
  }

  // Get current user
  getCurrentUser(): Observable<UserResponse> {

    return this.api.get<UserResponse>('users/me').pipe(
      tap(user => {
        this._currentUser.set(user);
        this._isAuthenticated.set(true);
      })
    );
  }

  // Restore authentication after page refresh
  initializeAuth(): Observable<void> {

    const token = this.getToken();

    if (!token) {
      return of(undefined);
    }

    return this.getCurrentUser().pipe(
      tap(() => {
        this.startRealtimeSession();
      }),
      map(() => undefined),
      catchError(() => {
        this.logout();
        return of(undefined);
      })
    );
  }

  // Logout
  logout(): void {

    this.stopWatchingNotifications?.();
    this.stopWatchingNotifications = undefined;

    this.websocket.disconnect();
    this.notificationService.reset();

    localStorage.removeItem('token');
    this._isAuthenticated.set(false);
    this._currentUser.set(null);
  }

}
