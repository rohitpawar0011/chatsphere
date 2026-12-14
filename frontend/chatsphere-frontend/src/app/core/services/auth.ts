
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
import { Websocket } from './websocket';

interface UserResponse {
  id: number;
  username: string;
  email: string;
  displayName: string;
  profilePicture: string | null;
}

interface LoginResponse {
  token: string;
  user: UserResponse;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private readonly api = inject(Api);
  private readonly websocket = inject(Websocket);

  private readonly _isAuthenticated = signal(false);
  readonly isAuthenticated = this._isAuthenticated.asReadonly();

  private readonly _currentUser = signal<UserResponse | null>(null);
  readonly currentUser = this._currentUser.asReadonly();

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

        this.connectWebSocket();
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

  // Get JWT token
  getToken(): string | null {
    return localStorage.getItem('token');
  }

  // Connect WebSocket using stored JWT
  private connectWebSocket(): void {

    const token = this.getToken();

    if (token) {
      this.websocket.connect(token);
    }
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
        this.connectWebSocket();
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

    this.websocket.disconnect();

    localStorage.removeItem('token');
    this._isAuthenticated.set(false);
    this._currentUser.set(null);
  }

}
