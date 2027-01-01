import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SettingsService } from '../../services/settings.service';
import { PrivacySettings } from './privacy-settings';

describe('PrivacySettings', () => {
  let fixture: ComponentFixture<PrivacySettings>;
  let settingsService: SettingsService;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [PrivacySettings]
    }).compileComponents();

    settingsService = TestBed.inject(SettingsService);
    fixture = TestBed.createComponent(PrivacySettings);
    fixture.detectChanges();
  });

  it('should toggle privacy preferences', () => {
    const checkbox = fixture.nativeElement.querySelector(
      'input[aria-label="Read receipts"]'
    ) as HTMLInputElement;
    expect(checkbox.checked).toBe(true);

    checkbox.click();
    fixture.detectChanges();
    expect(settingsService.privacy().readReceipts).toBe(false);
  });
});
