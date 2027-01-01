import { Component, inject } from '@angular/core';
import { LucideBell } from '@lucide/angular';

import {
  NotificationPreferences,
  SettingsService
} from '../../services/settings.service';

@Component({
  selector: 'app-notification-settings',
  standalone: true,
  imports: [LucideBell],
  templateUrl: './notification-settings.html',
  styleUrl: './notification-settings.css',
})
export class NotificationSettings {
  protected readonly settingsService = inject(SettingsService);

  toggle(key: keyof NotificationPreferences, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.settingsService.updateNotification(key, checked);
  }
}
