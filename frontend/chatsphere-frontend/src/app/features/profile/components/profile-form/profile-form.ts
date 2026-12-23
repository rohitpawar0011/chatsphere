import { Component, effect, inject, signal } from '@angular/core';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { AuthService } from '../../../../core/services/auth';
import { Avatar } from '../../../../shared/components/avatar/avatar';

@Component({
  selector: 'app-profile-form',
  standalone: true,
  imports: [ReactiveFormsModule, Avatar],
  templateUrl: './profile-form.html',
  styleUrl: './profile-form.css',
})
export class ProfileForm {

  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);

  protected readonly currentUser = this.authService.currentUser;
  protected readonly isSaving = signal(false);
  protected readonly successMessage = signal('');
  protected readonly errorMessage = signal('');

  readonly profileForm = this.fb.nonNullable.group({
    username: ['', [
      Validators.required,
      Validators.minLength(3),
      Validators.maxLength(50)
    ]],
    displayName: ['', [
      Validators.required,
      Validators.minLength(2),
      Validators.maxLength(100)
    ]],
    email: ['', [
      Validators.required,
      Validators.email,
      Validators.maxLength(100)
    ]],
    profilePicture: ['', [
      Validators.maxLength(500)
    ]]
  });

  constructor() {
    effect(() => {
      const user = this.currentUser();
      if (!user) {
        return;
      }

      this.profileForm.reset({
        username: user.username,
        displayName: user.displayName,
        email: user.email,
        profilePicture: user.profilePicture ?? ''
      }, { emitEvent: false });
    });
  }

  onReset(): void {
    const user = this.currentUser();
    if (!user) {
      return;
    }

    this.profileForm.reset({
      username: user.username,
      displayName: user.displayName,
      email: user.email,
      profilePicture: user.profilePicture ?? ''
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

    this.authService.updateProfile({
      username: raw.username.trim(),
      displayName: raw.displayName.trim(),
      email: raw.email.trim(),
      profilePicture: raw.profilePicture.trim()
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
}
