import {
  Component,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  signal
} from '@angular/core';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { AuthService } from '../../../../core/services/auth';
import { Avatar } from '../../../../shared/components/avatar/avatar';
import { ProfileService } from '../../services/profile.service';

const ALLOWED_AVATAR_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif'
];
const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

@Component({
  selector: 'app-profile-form',
  standalone: true,
  imports: [ReactiveFormsModule, Avatar],
  templateUrl: './profile-form.html',
  styleUrl: './profile-form.css',
})
export class ProfileForm implements OnInit, OnDestroy {

  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly profileService = inject(ProfileService);

  protected readonly currentUser = this.authService.currentUser;
  protected readonly isLoading = signal(false);
  protected readonly isSaving = signal(false);
  protected readonly isUploadingAvatar = signal(false);

  protected readonly successMessage = signal('');
  protected readonly errorMessage = signal('');
  protected readonly avatarSuccessMessage = signal('');
  protected readonly avatarErrorMessage = signal('');

  protected readonly selectedAvatarFile = signal<File | null>(null);
  protected readonly avatarPreviewUrl = signal<string | null>(null);

  protected readonly displayedAvatarUrl = computed(
    () => this.avatarPreviewUrl() ?? this.currentUser()?.profilePicture ?? null
  );

  readonly profileForm = this.fb.nonNullable.group({
    displayName: ['', [
      Validators.required,
      Validators.minLength(2),
      Validators.maxLength(100)
    ]],
    username: ['', [
      Validators.required,
      Validators.minLength(3),
      Validators.maxLength(50)
    ]]
  });

  constructor() {
    effect(() => {
      const user = this.currentUser();
      if (!user) {
        return;
      }

      this.profileForm.reset({
        displayName: user.displayName,
        username: user.username
      }, { emitEvent: false });
    });
  }

  ngOnInit(): void {
    this.isLoading.set(true);
    this.profileService.getMyProfile().subscribe({
      next: () => {
        this.isLoading.set(false);
      },
      error: (err) => {
        this.isLoading.set(false);
        if (!this.currentUser()) {
          this.errorMessage.set(
            err.error?.message || 'Unable to load profile details.'
          );
        }
      }
    });
  }

  ngOnDestroy(): void {
    this.revokePreviewUrl();
  }

  onAvatarSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;

    this.avatarErrorMessage.set('');
    this.avatarSuccessMessage.set('');

    if (!file) {
      return;
    }

    if (!ALLOWED_AVATAR_TYPES.includes(file.type.toLowerCase())) {
      this.avatarErrorMessage.set(
        'Only JPEG, PNG, WebP, and GIF images are allowed.'
      );
      input.value = '';
      return;
    }

    if (file.size > MAX_AVATAR_SIZE_BYTES) {
      this.avatarErrorMessage.set(
        'Avatar file size must not exceed 5 MB.'
      );
      input.value = '';
      return;
    }

    this.revokePreviewUrl();
    this.selectedAvatarFile.set(file);
    if (typeof URL.createObjectURL === 'function') {
      this.avatarPreviewUrl.set(URL.createObjectURL(file));
    }
  }

  cancelAvatarSelection(input?: HTMLInputElement): void {
    this.revokePreviewUrl();
    this.selectedAvatarFile.set(null);
    this.avatarErrorMessage.set('');
    if (input) {
      input.value = '';
    }
  }

  uploadSelectedAvatar(input?: HTMLInputElement): void {
    const file = this.selectedAvatarFile();
    if (!file || this.isUploadingAvatar()) {
      return;
    }

    this.isUploadingAvatar.set(true);
    this.avatarErrorMessage.set('');
    this.avatarSuccessMessage.set('');

    this.profileService.uploadAvatar(file).subscribe({
      next: () => {
        this.isUploadingAvatar.set(false);
        this.revokePreviewUrl();
        this.selectedAvatarFile.set(null);
        if (input) {
          input.value = '';
        }
        this.avatarSuccessMessage.set('Profile picture updated.');
      },
      error: (err) => {
        this.isUploadingAvatar.set(false);
        this.avatarErrorMessage.set(
          err.error?.message || 'Failed to upload profile picture. Please try again.'
        );
      }
    });
  }

  onReset(): void {
    const user = this.currentUser();
    if (!user) {
      return;
    }

    this.profileForm.reset({
      displayName: user.displayName,
      username: user.username
    });
    this.successMessage.set('');
    this.errorMessage.set('');
  }

  onSubmit(): void {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    const raw = this.profileForm.getRawValue();
    this.isSaving.set(true);
    this.successMessage.set('');
    this.errorMessage.set('');

    this.profileService.updateProfile({
      displayName: raw.displayName.trim(),
      username: raw.username.trim()
    }).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.successMessage.set('Profile updated successfully.');
      },
      error: (error) => {
        this.isSaving.set(false);
        this.errorMessage.set(
          error.error?.message || 'Failed to update profile. Please try again.'
        );
      }
    });
  }

  private revokePreviewUrl(): void {
    const url = this.avatarPreviewUrl();
    if (url && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(url);
    }
    this.avatarPreviewUrl.set(null);
  }
}
