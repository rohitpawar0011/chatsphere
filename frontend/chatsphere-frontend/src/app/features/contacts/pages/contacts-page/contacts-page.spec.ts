import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';

import { ChatService } from '../../../chat/services/chat';
import { Contact } from '../../models/contact.models';
import { ContactService } from '../../services/contact.service';
import { ContactsPage } from './contacts-page';

describe('ContactsPage', () => {
  let component: ContactsPage;
  let fixture: ComponentFixture<ContactsPage>;
  let contactServiceSpy: {
    getContacts: ReturnType<typeof vi.fn>;
    addContact: ReturnType<typeof vi.fn>;
    removeContact: ReturnType<typeof vi.fn>;
  };
  let chatServiceSpy: {
    searchUsers: ReturnType<typeof vi.fn>;
    startPrivateConversation: ReturnType<typeof vi.fn>;
  };
  let dialogSpy: { open: ReturnType<typeof vi.fn> };
  let router: Router;

  const bob: Contact = {
    id: 1,
    contactUserId: 2,
    username: 'bob',
    displayName: 'Bob Builder',
    profilePicture: null,
    nickname: null,
    createdAt: '2026-01-01T10:00:00'
  };

  beforeEach(async () => {
    contactServiceSpy = {
      getContacts: vi.fn(() => of([bob])),
      addContact: vi.fn(() =>
        of({
          id: 2,
          contactUserId: 3,
          username: 'carol',
          displayName: 'Carol Lee',
          profilePicture: null,
          nickname: 'Team Lead',
          createdAt: '2026-01-02T10:00:00'
        })
      ),
      removeContact: vi.fn(() => of(undefined))
    };

    chatServiceSpy = {
      searchUsers: vi.fn(() =>
        of([{ id: 3, username: 'carol', displayName: 'Carol Lee', profilePicture: null }])
      ),
      startPrivateConversation: vi.fn(() => of({ id: '10' }))
    };

    dialogSpy = {
      open: vi.fn(() => ({ afterClosed: () => of(true) }))
    };

    await TestBed.configureTestingModule({
      imports: [ContactsPage],
      providers: [
        provideRouter([]),
        { provide: ContactService, useValue: contactServiceSpy },
        { provide: ChatService, useValue: chatServiceSpy },
        { provide: MatDialog, useValue: dialogSpy }
      ]
    }).compileComponents();

    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(ContactsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should load and display saved contacts', () => {
    expect(contactServiceSpy.getContacts).toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Bob Builder');
  });

  it('should add a contact with optional nickname', () => {
    component['nicknameInput'].set('Team Lead');
    component.addContact({
      id: 3,
      username: 'carol',
      displayName: 'Carol Lee',
      profilePicture: null
    });
    fixture.detectChanges();

    expect(contactServiceSpy.addContact).toHaveBeenCalledWith({
      contactUserId: 3,
      nickname: 'Team Lead'
    });
    expect(component.isAlreadyContact(3)).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Carol Lee');
  });

  it('should start private chat and navigate to /chat when messaging a contact', () => {
    component.messageContact(bob);

    expect(chatServiceSpy.startPrivateConversation).toHaveBeenCalledWith(2);
    expect(router.navigate).toHaveBeenCalledWith(['/chat']);
  });

  it('should confirm and remove a contact', () => {
    component.confirmRemoveContact(bob);
    fixture.detectChanges();

    expect(dialogSpy.open).toHaveBeenCalled();
    expect(contactServiceSpy.removeContact).toHaveBeenCalledWith(2);
    expect(component['contacts']().length).toBe(0);
    expect(fixture.nativeElement.textContent).toContain('No contacts yet');
  });

  it('should display load error and allow retry', () => {
    contactServiceSpy.getContacts.mockReturnValueOnce(
      throwError(() => ({ error: { message: 'Server unavailable' } }))
    );

    component.loadContacts();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Server unavailable');
  });
});
