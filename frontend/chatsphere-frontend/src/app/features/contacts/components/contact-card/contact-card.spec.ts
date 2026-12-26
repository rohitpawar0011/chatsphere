import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ContactCard } from './contact-card';

describe('ContactCard', () => {
  let component: ContactCard;
  let fixture: ComponentFixture<ContactCard>;

  const mockContact = {
    id: 1,
    contactUserId: 2,
    username: 'bob',
    displayName: 'Bob Builder',
    profilePicture: null,
    nickname: 'Bobby',
    createdAt: '2026-01-01T10:00:00'
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ContactCard]
    }).compileComponents();

    fixture = TestBed.createComponent(ContactCard);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('contact', mockContact);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should display contact details and emit message/remove actions', () => {
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Bob Builder');
    expect(text).toContain('@bob');
    expect(text).toContain('Bobby');

    const msgSpy = vi.fn();
    const removeSpy = vi.fn();
    component.messageClicked.subscribe(msgSpy);
    component.removeClicked.subscribe(removeSpy);

    const msgBtn = fixture.nativeElement.querySelector(
      'button[aria-label="Message Bob Builder"]'
    ) as HTMLButtonElement;
    const removeBtn = fixture.nativeElement.querySelector(
      'button[aria-label="Remove Bob Builder"]'
    ) as HTMLButtonElement;

    msgBtn.click();
    removeBtn.click();

    expect(msgSpy).toHaveBeenCalledWith(mockContact);
    expect(removeSpy).toHaveBeenCalledWith(mockContact);
  });
});
