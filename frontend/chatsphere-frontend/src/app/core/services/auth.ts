
import { Injectable, inject, signal } from '@angular/core';
import { Observable, switchMap, tap } from 'rxjs';
import { Api } from './api';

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

  private readonly _isAuthenticated = signal(
    !!localStorage.getItem('token')
  );

  readonly isAuthenticated = this._isAuthenticated.asReadonly();

  login(email: string, password: string): Observable<LoginResponse> {

    return this.api.post<LoginResponse>('auth/login', {
      email,
      password
    }).pipe(
      tap(response => {
        localStorage.setItem('token', response.token);
        this._isAuthenticated.set(true);
      })
    );
  }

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

  getToken(): string | null {
    return localStorage.getItem('token');
  }
  getCurrentUser(): Observable<UserResponse> {
    return this.api.get<UserResponse>('users/me');
  }

  logout(): void {
    localStorage.removeItem('token');
    this._isAuthenticated.set(false);
  }

}
