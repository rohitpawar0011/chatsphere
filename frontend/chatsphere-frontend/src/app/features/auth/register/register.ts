
import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink
  ],
  templateUrl: './register.html',
  styleUrl: './register.css'
})
export class Register {

  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  isSubmitting = false;
  errorMessage = '';

  readonly registerForm = this.fb.nonNullable.group({
    username: ['', [
      Validators.required,
      Validators.minLength(3),
      Validators.maxLength(50)
    ]],

    name: ['', [
      Validators.required,
      Validators.minLength(2),
      Validators.maxLength(100)
    ]],

    email: ['', [
      Validators.required,
      Validators.email,
      Validators.maxLength(100)
    ]],

    password: ['', [
      Validators.required,
      Validators.minLength(8),
      Validators.maxLength(100)
    ]],

    confirmPassword: ['', [
      Validators.required
    ]]
  });

  isPasswordMismatch(): boolean {
    const password = this.registerForm.controls.password.value;
    const confirmPassword = this.registerForm.controls.confirmPassword.value;

    return password !== confirmPassword;
  }

  onSubmit(): void {

    if (this.registerForm.invalid || this.isPasswordMismatch()) {
      this.registerForm.markAllAsTouched();
      return;
    }

    const { username, name, email, password } =
      this.registerForm.getRawValue();

    this.isSubmitting = true;
    this.errorMessage = '';

    this.authService.register(
      username,
      email,
      password,
      name
    ).subscribe({
      next: () => {
        this.isSubmitting = false;
        this.router.navigate(['/chat']);
      },

      error: (error) => {
        this.isSubmitting = false;

        this.errorMessage =
          error.error?.message ||
          'Registration failed. Please try again.';

        console.error('Registration error:', error);
      }
    });
  }
}
