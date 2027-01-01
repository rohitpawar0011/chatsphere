import { Component, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Router, RouterLink } from '@angular/router';
import { LucideLogOut, LucideUser } from '@lucide/angular';

import { AuthService } from '../../../../core/services/auth';
import { Avatar } from '../../../../shared/components/avatar/avatar';
import { ConfirmationDialog } from '../../../../shared/components/confirmation-dialog/confirmation-dialog';

@Component({
  selector: 'app-account-settings',
  standalone: true,
  imports: [
    RouterLink,
    Avatar,
    LucideUser,
    LucideLogOut
  ],
  templateUrl: './account-settings.html',
  styleUrl: './account-settings.css',
})
export class AccountSettings {
  protected readonly authService = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);

  logout(): void {
    const dialogRef = this.dialog.open(ConfirmationDialog, {
      width: '400px',
      data: {
        title: 'Logout',
        message: 'Are you sure you want to logout?',
        confirmText: 'Logout',
        cancelText: 'Cancel'
      }
    });

    dialogRef.afterClosed().subscribe(confirmed => {
      if (confirmed === true) {
        this.authService.logout();
        void this.router.navigate(['/login']);
      }
    });
  }
}
