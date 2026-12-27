import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { AuthService, UserResponse } from '../../../../core/services/auth';
import { ProfileResponse } from '../../models/profile.models';
import { ProfileService } from '../../services/profile.service';
import { ProfileForm } from './profile-form';

describe('ProfileForm', () => {
  let component: ProfileForm;
  let fixture: ComponentFixture<ProfileForm>;
  let currentUser: ReturnType<typeof signal<UserResponse | null>>;
  let profileServiceSpy: {
    getMyProfile: ReturnType<typeof vi.fn>;
    updateProfile: ReturnType<typeof vi.fn>;
    uploadAvatar: ReturnType<typeof vi.fn>;
  };

  const mockProfile: ProfileResponse = {
    id: 1,
    username: 'alice',
    displayName: 'Alice',
    email: 'alice@example.com',
    profilePicture: null
  };

  beforeEach(async () => {
    currentUser = signal<UserResponse | null>(mockProfile);

    profileServiceSpy = {
      getMyProfile: vi.fn(() => of(mockProfile)),
      updateProfile: vi.fn(() => of({ ...mockProfile, displayName: 'Alice Smith' })),
      uploadAvatar: vi.fn(() =>
        of({ ...mockProfile, profilePicture: '/uploads/avatars/new.png' })
      )
    };

    await TestBed.configureTestingModule({
      imports: [ProfileForm],
      providers: [
        { provide: AuthService, useValue: { currentUser: currentUser.asReadonly() } },
        { provide: ProfileService, useValue: profileServiceSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ProfileForm);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should load profile and save updated displayName and username', () => {
    expect(profileServiceSpy.getMyProfile).toHaveBeenCalled();

    component.profileForm.setValue({
      displayName: 'Alice Smith',
      username: 'alice'
    });
    component.onSubmit();
    fixture.detectChanges();

    expect(profileServiceSpy.updateProfile).toHaveBeenCalledWith({
      displayName: 'Alice Smith',
      username: 'alice'
    });
    expect(fixture.nativeElement.textContent).toContain('Profile updated successfully.');
  });

  it('should validate unsupported avatar file type', () => {
    const input = document.createElement('input');
    input.type = 'file';
    const badFile = new File(['data'], 'bad.pdf', { type: 'application/pdf' });
    Object.defineProperty(input, 'files', { value: [badFile] });

    component.onAvatarSelected({ target: input } as unknown as Event);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Only JPEG, PNG, WebP, and GIF images are allowed.'
    );
    expect(profileServiceSpy.uploadAvatar).not.toHaveBeenCalled();
  });

  it('should validate and upload valid avatar image', () => {
    const input = document.createElement('input');
    input.type = 'file';
    const validFile = new File(['img'], 'pic.png', { type: 'image/png' });
    Object.defineProperty(input, 'files', { value: [validFile] });

    component.onAvatarSelected({ target: input } as unknown as Event);
    component.uploadSelectedAvatar(input);
    fixture.detectChanges();

    expect(profileServiceSpy.uploadAvatar).toHaveBeenCalledWith(validFile);
    expect(fixture.nativeElement.textContent).toContain('Profile picture updated.');
  });
});
