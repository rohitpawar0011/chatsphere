import { TestBed } from '@angular/core/testing';

import {
  DEFAULT_USER_SETTINGS,
  SETTINGS_STORAGE_KEY,
  SettingsService
} from './settings.service';

describe('SettingsService', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it('should load defaults, apply dark theme class, and persist updates', () => {
    const service = TestBed.inject(SettingsService);
    TestBed.flushEffects();

    expect(service.settings()).toEqual(DEFAULT_USER_SETTINGS);
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    service.setTheme('dark');
    service.updateNotification('sound', false);
    service.updatePrivacy('readReceipts', false);
    TestBed.flushEffects();

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    const saved = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY)!);
    expect(saved.theme).toBe('dark');
    expect(saved.notifications.sound).toBe(false);
    expect(saved.privacy.readReceipts).toBe(false);

    service.resetDefaults();
    TestBed.flushEffects();
    expect(service.theme()).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('should restore saved preferences from localStorage', () => {
    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({
        theme: 'dark',
        notifications: { sound: false, desktopAlerts: true, messagePreview: false },
        privacy: { readReceipts: false, showOnlineStatus: true }
      })
    );

    TestBed.resetTestingModule();
    const service = TestBed.inject(SettingsService);
    TestBed.flushEffects();

    expect(service.theme()).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(service.notifications().desktopAlerts).toBe(true);
    expect(service.privacy().readReceipts).toBe(false);
  });
});
