import { Injectable, computed, effect, signal } from '@angular/core';

export type ThemeMode = 'light' | 'dark';

export interface NotificationPreferences {
  sound: boolean;
  desktopAlerts: boolean;
  messagePreview: boolean;
}

export interface PrivacyPreferences {
  readReceipts: boolean;
  showOnlineStatus: boolean;
}

export interface UserSettings {
  theme: ThemeMode;
  notifications: NotificationPreferences;
  privacy: PrivacyPreferences;
}

export const SETTINGS_STORAGE_KEY = 'chatsphere_settings';

export const DEFAULT_USER_SETTINGS: UserSettings = {
  theme: 'light',
  notifications: {
    sound: true,
    desktopAlerts: false,
    messagePreview: true
  },
  privacy: {
    readReceipts: true,
    showOnlineStatus: true
  }
};

@Injectable({
  providedIn: 'root'
})
export class SettingsService {

  private readonly _settings = signal<UserSettings>(this.loadSettings());
  readonly settings = this._settings.asReadonly();

  readonly theme = computed(() => this._settings().theme);
  readonly notifications = computed(() => this._settings().notifications);
  readonly privacy = computed(() => this._settings().privacy);

  constructor() {
    // Sync Tailwind dark mode class and persist settings whenever they change.
    effect(() => {
      const current = this._settings();
      this.applyThemeClass(current.theme);
      this.saveSettings(current);
    });
  }

  setTheme(theme: ThemeMode): void {
    this._settings.update(current => ({
      ...current,
      theme
    }));
  }

  toggleTheme(): void {
    this.setTheme(this.theme() === 'dark' ? 'light' : 'dark');
  }

  updateNotification<K extends keyof NotificationPreferences>(
    key: K,
    value: NotificationPreferences[K]
  ): void {
    this._settings.update(current => ({
      ...current,
      notifications: {
        ...current.notifications,
        [key]: value
      }
    }));
  }

  updatePrivacy<K extends keyof PrivacyPreferences>(
    key: K,
    value: PrivacyPreferences[K]
  ): void {
    this._settings.update(current => ({
      ...current,
      privacy: {
        ...current.privacy,
        [key]: value
      }
    }));
  }

  resetDefaults(): void {
    this._settings.set({
      theme: DEFAULT_USER_SETTINGS.theme,
      notifications: { ...DEFAULT_USER_SETTINGS.notifications },
      privacy: { ...DEFAULT_USER_SETTINGS.privacy }
    });
  }

  private applyThemeClass(theme: ThemeMode): void {
    if (typeof document === 'undefined') {
      return;
    }
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }

  private loadSettings(): UserSettings {
    if (typeof localStorage === 'undefined') {
      return {
        theme: DEFAULT_USER_SETTINGS.theme,
        notifications: { ...DEFAULT_USER_SETTINGS.notifications },
        privacy: { ...DEFAULT_USER_SETTINGS.privacy }
      };
    }

    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) {
        return {
          theme: DEFAULT_USER_SETTINGS.theme,
          notifications: { ...DEFAULT_USER_SETTINGS.notifications },
          privacy: { ...DEFAULT_USER_SETTINGS.privacy }
        };
      }

      const parsed = JSON.parse(raw) as Partial<UserSettings>;
      return {
        theme: parsed.theme === 'dark' ? 'dark' : 'light',
        notifications: {
          sound: parsed.notifications?.sound ?? DEFAULT_USER_SETTINGS.notifications.sound,
          desktopAlerts: parsed.notifications?.desktopAlerts ?? DEFAULT_USER_SETTINGS.notifications.desktopAlerts,
          messagePreview: parsed.notifications?.messagePreview ?? DEFAULT_USER_SETTINGS.notifications.messagePreview
        },
        privacy: {
          readReceipts: parsed.privacy?.readReceipts ?? DEFAULT_USER_SETTINGS.privacy.readReceipts,
          showOnlineStatus: parsed.privacy?.showOnlineStatus ?? DEFAULT_USER_SETTINGS.privacy.showOnlineStatus
        }
      };
    } catch {
      return {
        theme: DEFAULT_USER_SETTINGS.theme,
        notifications: { ...DEFAULT_USER_SETTINGS.notifications },
        privacy: { ...DEFAULT_USER_SETTINGS.privacy }
      };
    }
  }

  private saveSettings(settings: UserSettings): void {
    if (typeof localStorage === 'undefined') {
      return;
    }
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota or privacy-mode errors.
    }
  }
}
