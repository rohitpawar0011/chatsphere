import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/services/auth';
import { ProfileResponse } from '../models/profile.models';
import { ProfileService } from './profile.service';

describe('ProfileService', () => {
  let service: ProfileService;
  let httpMock: HttpTestingController;
  let authServiceSpy: { setCurrentUser: ReturnType<typeof vi.fn> };

  const mockProfile: ProfileResponse = {
    id: 1,
    username: 'alice',
    displayName: 'Alice',
    email: 'alice@example.com',
    profilePicture: '/uploads/avatars/avatar.png',
    createdAt: '2026-01-01T10:00:00',
    updatedAt: '2026-01-02T10:00:00'
  };

  beforeEach(() => {
    authServiceSpy = {
      setCurrentUser: vi.fn()
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: authServiceSpy }
      ]
    });

    service = TestBed.inject(ProfileService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should fetch current profile and sync AuthService signal', () => {
    let result: ProfileResponse | undefined;
    service.getMyProfile().subscribe(res => (result = res));

    const req = httpMock.expectOne(`${environment.apiUrl}/profile/me`);
    expect(req.request.method).toBe('GET');
    req.flush(mockProfile);

    expect(result?.username).toBe('alice');
    expect(authServiceSpy.setCurrentUser).toHaveBeenCalledWith({
      id: 1,
      username: 'alice',
      email: 'alice@example.com',
      displayName: 'Alice',
      profilePicture: '/uploads/avatars/avatar.png'
    });
  });

  it('should update profile and sync AuthService signal', () => {
    service.updateProfile({ displayName: 'Alice Smith', username: 'alice_s' }).subscribe();

    const req = httpMock.expectOne(`${environment.apiUrl}/profile/me`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ displayName: 'Alice Smith', username: 'alice_s' });
    req.flush({ ...mockProfile, displayName: 'Alice Smith', username: 'alice_s' });

    expect(authServiceSpy.setCurrentUser).toHaveBeenCalledWith(
      expect.objectContaining({ displayName: 'Alice Smith', username: 'alice_s' })
    );
  });

  it('should upload avatar via FormData and sync AuthService signal', () => {
    const file = new File(['png-bytes'], 'avatar.png', { type: 'image/png' });
    service.uploadAvatar(file).subscribe();

    const req = httpMock.expectOne(`${environment.apiUrl}/profile/me/avatar`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body instanceof FormData).toBe(true);
    expect((req.request.body as FormData).get('file')).toBe(file);
    req.flush(mockProfile);

    expect(authServiceSpy.setCurrentUser).toHaveBeenCalledWith(
      expect.objectContaining({ profilePicture: '/uploads/avatars/avatar.png' })
    );
  });
});
