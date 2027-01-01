import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';

import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { LucideBell } from '@lucide/angular';

import { ConfirmationDialog } from '../../shared/components/confirmation-dialog/confirmation-dialog';
import { Avatar } from '../../shared/components/avatar/avatar';
import { RelativeTimePipe } from '../../shared/pipes/relative-time-pipe';
import { AppNotification, Notification } from '../../core/services/notification';
import { AuthService } from '../../core/services/auth';
import { ChatService } from '../../features/chat/services/chat';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [
    RelativeTimePipe,
    MatButtonModule,
    MatMenuModule,
    MatDialogModule,
    LucideBell,
    Avatar
  ],
  templateUrl: './header.html',
  styleUrl: './header.css'
})
export class Header {

  private readonly dialog = inject(MatDialog);
  protected readonly notificationService = inject(Notification);
  protected readonly authService = inject(AuthService);
  private readonly chatService = inject(ChatService);
  private readonly router = inject(Router);

  openNotification(notification: AppNotification): void {
    this.notificationService.markAsRead(notification.id);

    if (notification.type === 'CONTACT_ADDED') {
      void this.router.navigate(['/contacts']);
      return;
    }

    const conversationId = notification.conversationId ?? notification.referenceId;
    if (conversationId != null) {
      this.chatService.selectConversation(String(conversationId));
      void this.router.navigate(['/chat']);
    }
  }

  markAllAsRead(): void {
    this.notificationService.markAllAsRead();
  }

  clearNotifications(): void {
    this.notificationService.clearAll();
  }

  goToProfile(): void {
    void this.router.navigate(['/profile']);
  }

  goToSettings(): void {
    void this.router.navigate(['/settings']);
  }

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

    dialogRef.afterClosed().subscribe(result => {
      if (result === true) {
        this.authService.logout();
        void this.router.navigate(['/login']);
      }
    });
  }

}