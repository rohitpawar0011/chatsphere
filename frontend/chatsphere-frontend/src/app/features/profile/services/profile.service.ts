import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';

import { Api } from '../../../core/services/api';
import { AuthService } from '../../../core/services/auth';
import { ProfileResponse, ProfileUpdateRequest } from '../models/profile.models';

@Injectable({
  providedIn: 'root'
})
export class ProfileService {

  private readonly api = inject(Api);
  private readonly authService = inject(AuthService);

  getMyProfile(): Observable<ProfileResponse> {
    return this.api.get<ProfileResponse>('profile/me').pipe(
      tap(profile => this.syncCurrentUser(profile))
    );
  }

  updateProfile(request: ProfileUpdateRequest): Observable<ProfileResponse> {
    return this.api.put<ProfileResponse>('profile/me', request).pipe(
      tap(profile => this.syncCurrentUser(profile))
    );
  }

  uploadAvatar(file: File): Observable<ProfileResponse> {
    const formData = new FormData();
    formData.append('file', file);

    return this.api.post<ProfileResponse>('profile/me/avatar', formData).pipe(
      tap(profile => this.syncCurrentUser(profile))
    );
  }

  private syncCurrentUser(profile: ProfileResponse): void {
    this.authService.setCurrentUser({
      id: profile.id,
      username: profile.username,
      email: profile.email,
      displayName: profile.displayName,
      profilePicture: profile.profilePicture
    });
  }
}
