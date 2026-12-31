import { Injectable, computed, inject, signal } from '@angular/core';
import { Api } from './api';

export type NotificationType = 'NEW_MESSAGE' | 'GROUP_INVITE' | 'CONTACT_ADDED';

export interface AppNotification {
  id: string;
  type?: NotificationType;
  title: string;
  message: string;
  referenceId?: number | null;
  conversationId?: number | null;
  messageId?: number | null;
  createdAt: Date;
  read: boolean;
}

export interface IncomingNotification {
  id?: number | string;
  type?: NotificationType;
  title: string;
  message: string;
  referenceId?: number | null;
  conversationId?: number | null;
  messageId?: number | null;
  read?: boolean;
  isRead?: boolean;
  createdAt?: string | Date;
}

interface NotificationResponse {
  id: number;
  type?: NotificationType;
  title: string;
  message: string;
  referenceId?: number | null;
  conversationId: number | null;
  messageId: number | null;
  read: boolean;
  isRead?: boolean;
  createdAt: string;
}

@Injectable({
  providedIn: 'root'
})
export class Notification {

  private readonly api = inject(Api);

  private readonly _notifications = signal<AppNotification[]>([]);

  readonly notifications = this._notifications.asReadonly();

  readonly unreadCount = computed(() =>
    this._notifications().filter(notification => !notification.read).length
  );

  // Load persisted notifications from backend.
  loadNotifications(): void {
    this.api.get<NotificationResponse[]>('notifications').subscribe({
      next: (items) => {
        const mapped = items.map(item => this.mapResponse(item));
        this._notifications.update(current => {
          const map = new Map<string, AppNotification>();
          [...mapped, ...current].forEach(n => map.set(n.id, n));
          return Array.from(map.values()).sort(
            (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
          );
        });
      },
      error: (error) => {
        console.error('Failed to load notifications:', error);
      }
    });
  }

  addIncomingNotification(notification: IncomingNotification): void {
    const id = notification.id != null ? String(notification.id) : crypto.randomUUID();
    const createdAt = notification.createdAt
      ? new Date(notification.createdAt)
      : new Date();

    const mapped: AppNotification = {
      id,
      type: notification.type,
      title: notification.title,
      message: notification.message,
      referenceId: notification.referenceId ?? null,
      conversationId: notification.conversationId ?? null,
      messageId: notification.messageId ?? null,
      createdAt,
      read: notification.isRead ?? notification.read ?? false
    };

    // Deduplicate by notification id.
    this._notifications.update(current => {
      if (current.some(existing => existing.id === mapped.id)) {
        return current;
      }
      return [mapped, ...current].sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
      );
    });
  }

  // Add local notification
  addNotification(title: string, message: string): void {
    this.addIncomingNotification({ title, message });
  }

  // Mark notification as read (persisted when id is numeric backend id)
  markAsRead(id: string): void {
    const target = this._notifications().find(n => n.id === id);
    if (!target || target.read) {
      return;
    }

    this._notifications.update(current =>
      current.map(notification =>
        notification.id === id
          ? { ...notification, read: true }
          : notification
      )
    );

    if (/^\d+$/.test(id)) {
      this.api.patch<NotificationResponse>(`notifications/${id}/read`, {}).subscribe({
        error: (error) => {
          console.error('Failed to mark notification as read:', error);
          this._notifications.update(current =>
            current.map(notification =>
              notification.id === id
                ? { ...notification, read: false }
                : notification
            )
          );
        }
      });
    }
  }

  // Mark all notifications as read
  markAllAsRead(): void {
    const previous = this._notifications();
    this._notifications.update(current =>
      current.map(notification => ({
        ...notification,
        read: true
      }))
    );

    this.api.patch<void>('notifications/read-all', {}).subscribe({
      error: (error) => {
        console.error('Failed to mark all notifications as read:', error);
        this._notifications.set(previous);
      }
    });
  }

  // Remove notification
  removeNotification(id: string): void {
    const previous = this._notifications();
    this._notifications.update(current =>
      current.filter(notification => notification.id !== id)
    );

    if (/^\d+$/.test(id)) {
      this.api.delete<void>(`notifications/${id}`).subscribe({
        error: (error) => {
          console.error('Failed to delete notification:', error);
          this._notifications.set(previous);
        }
      });
    }
  }

  // Clear all notifications
  clearAll(): void {
    const previous = this._notifications();
    this._notifications.set([]);

    this.api.delete<void>('notifications').subscribe({
      error: (error) => {
        console.error('Failed to clear notifications:', error);
        this._notifications.set(previous);
      }
    });
  }

  // Reset local state on logout without deleting server notifications.
  reset(): void {
    this._notifications.set([]);
  }

  private mapResponse(item: NotificationResponse): AppNotification {
    return {
      id: String(item.id),
      type: item.type,
      title: item.title,
      message: item.message,
      referenceId: item.referenceId ?? null,
      conversationId: item.conversationId,
      messageId: item.messageId,
      createdAt: new Date(item.createdAt),
      read: item.isRead ?? item.read
    };
  }
}