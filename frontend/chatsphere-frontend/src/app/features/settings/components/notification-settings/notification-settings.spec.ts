import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SettingsService } from '../../services/settings.service';
import { NotificationSettings } from './notification-settings';

describe('NotificationSettings', () => {
  let fixture: ComponentFixture<NotificationSettings>;
  let settingsService: SettingsService;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [NotificationSettings]
    }).compileComponents();

    settingsService = TestBed.inject(SettingsService);
    fixture = TestBed.createComponent(NotificationSettings);
    fixture.detectChanges();
  });

  it('should toggle notification preferences', () => {
    const checkbox = fixture.nativeElement.querySelector(
      'input[aria-label="Sound alerts"]'
    ) as HTMLInputElement;
    expect(checkbox.checked).toBe(true);

    checkbox.click();
    fixture.detectChanges();
    expect(settingsService.notifications().sound).toBe(false);
  });
});
