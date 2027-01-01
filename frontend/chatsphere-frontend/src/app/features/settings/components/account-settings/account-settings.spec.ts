import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';

import { AuthService } from '../../../../core/services/auth';
import { AccountSettings } from './account-settings';

describe('AccountSettings', () => {
  let component: AccountSettings;
  let fixture: ComponentFixture<AccountSettings>;
  let authServiceSpy: {
    currentUser: ReturnType<ReturnType<typeof signal<{ id: number; username: string; email: string; displayName: string; profilePicture: string | null }>>['asReadonly']>;
    logout: ReturnType<typeof vi.fn>;
  };
  let dialogSpy: { open: ReturnType<typeof vi.fn> };
  let router: Router;

  beforeEach(async () => {
    authServiceSpy = {
      currentUser: signal({
        id: 1,
        username: 'alice',
        email: 'alice@example.com',
        displayName: 'Alice',
        profilePicture: null
      }).asReadonly(),
      logout: vi.fn()
    };

    dialogSpy = {
      open: vi.fn(() => ({ afterClosed: () => of(true) }))
    };

    await TestBed.configureTestingModule({
      imports: [AccountSettings],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceSpy },
        { provide: MatDialog, useValue: dialogSpy }
      ]
    }).compileComponents();

    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(AccountSettings);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should display user details and confirm logout', () => {
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Alice');
    expect(text).toContain('alice@example.com');

    component.logout();
    expect(dialogSpy.open).toHaveBeenCalled();
    expect(authServiceSpy.logout).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });
});
