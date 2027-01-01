import { Component, inject } from '@angular/core';
import { LucideShield } from '@lucide/angular';

import {
  PrivacyPreferences,
  SettingsService
} from '../../services/settings.service';

@Component({
  selector: 'app-privacy-settings',
  standalone: true,
  imports: [LucideShield],
  templateUrl: './privacy-settings.html',
  styleUrl: './privacy-settings.css',
})
export class PrivacySettings {
  protected readonly settingsService = inject(SettingsService);

  toggle(key: keyof PrivacyPreferences, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.settingsService.updatePrivacy(key, checked);
  }
}
