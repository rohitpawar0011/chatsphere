import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ContactList } from './contact-list';

describe('ContactList', () => {
  let component: ContactList;
  let fixture: ComponentFixture<ContactList>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ContactList]
    }).compileComponents();

    fixture = TestBed.createComponent(ContactList);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('contacts', []);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should show empty state when there are no contacts', () => {
    expect(component).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('No contacts yet');
  });

  it('should show loading state while loading', () => {
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Loading contacts...');
  });
});
