import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { AuthService } from '../../../../core/services/auth';
import { ProfileService } from '../../services/profile.service';
import { ProfilePage } from './profile-page';

describe('ProfilePage', () => {
  let component: ProfilePage;
  let fixture: ComponentFixture<ProfilePage>;

  beforeEach(async () => {
    const user = {
      id: 1,
      username: 'alice',
      displayName: 'Alice',
      email: 'alice@example.com',
      profilePicture: null
    };

    await TestBed.configureTestingModule({
      imports: [ProfilePage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: signal(user).asReadonly() } },
        {
          provide: ProfileService,
          useValue: {
            getMyProfile: vi.fn(() => of(user)),
            updateProfile: vi.fn(() => of(user)),
            uploadAvatar: vi.fn(() => of(user))
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ProfilePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create and render profile heading', () => {
    expect(component).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Your Profile');
  });
});
