import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../../../core/services/auth';
import { SettingsService } from '../../services/settings.service';
import { SettingsPage } from './settings-page';

describe('SettingsPage', () => {
  let component: SettingsPage;
  let fixture: ComponentFixture<SettingsPage>;
  let settingsService: SettingsService;

  beforeEach(async () => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');

    await TestBed.configureTestingModule({
      imports: [SettingsPage],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            currentUser: signal({
              id: 1,
              username: 'alice',
              email: 'alice@example.com',
              displayName: 'Alice',
              profilePicture: null
            }).asReadonly(),
            logout: vi.fn()
          }
        }
      ]
    }).compileComponents();

    settingsService = TestBed.inject(SettingsService);
    fixture = TestBed.createComponent(SettingsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it('should render all settings sections and toggle theme', () => {
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Settings');
    expect(text).toContain('Account');
    expect(text).toContain('Appearance');
    expect(text).toContain('Notifications');
    expect(text).toContain('Privacy');

    component.setTheme('dark');
    TestBed.flushEffects();
    expect(settingsService.theme()).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });
});
