
import { Component, inject } from '@angular/core';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink
  ],
  templateUrl: './login.html',
  styleUrl: './login.css'
})
export class Login {

  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  isSubmitting = false;
  errorMessage = '';

  readonly loginForm = this.fb.nonNullable.group({
    email: ['', [
      Validators.required,
      Validators.email
    ]],

    password: ['', [
      Validators.required,
      Validators.minLength(8)
    ]]
  });

  onSubmit(): void {

    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    const { email, password } = this.loginForm.getRawValue();

    this.isSubmitting = true;
    this.errorMessage = '';

    this.authService.login(email, password).subscribe({

      next: () => {

  this.authService.getCurrentUser().subscribe({

    next: (user) => {
      console.log('Authenticated user:', user);

      this.isSubmitting = false;
      this.router.navigate(['/chat']);
    },

    error: (error) => {
      this.isSubmitting = false;

      this.errorMessage =
        'Unable to retrieve your profile. Please try again.';

      console.error('Get current user error:', error);
    }

  });

},

      error: (error) => {
        this.isSubmitting = false;

        this.errorMessage =
          error.error?.message ||
          'Invalid email or password. Please try again.';

        console.error('Login error:', error);
      }

    });
  }

}
