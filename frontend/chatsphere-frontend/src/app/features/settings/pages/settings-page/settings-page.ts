import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideMoon, LucideSun } from '@lucide/angular';

import { AccountSettings } from '../../components/account-settings/account-settings';
import { NotificationSettings } from '../../components/notification-settings/notification-settings';
import { PrivacySettings } from '../../components/privacy-settings/privacy-settings';
import { SettingsService, ThemeMode } from '../../services/settings.service';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [
    RouterLink,
    AccountSettings,
    NotificationSettings,
    PrivacySettings,
    LucideSun,
    LucideMoon
  ],
  templateUrl: './settings-page.html',
  styleUrl: './settings-page.css',
})
export class SettingsPage {
  protected readonly settingsService = inject(SettingsService);

  setTheme(theme: ThemeMode): void {
    this.settingsService.setTheme(theme);
  }

  resetDefaults(): void {
    this.settingsService.resetDefaults();
  }
}
