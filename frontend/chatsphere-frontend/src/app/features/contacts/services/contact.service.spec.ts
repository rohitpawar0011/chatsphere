import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { environment } from '../../../../environments/environment';
import { Contact } from '../models/contact.models';
import { ContactService } from './contact.service';

describe('ContactService', () => {
  let service: ContactService;
  let httpMock: HttpTestingController;

  const mockContact: Contact = {
    id: 10,
    contactUserId: 2,
    username: 'bob',
    displayName: 'Bob Builder',
    profilePicture: null,
    nickname: 'Bobby',
    createdAt: '2026-01-01T10:00:00'
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });

    service = TestBed.inject(ContactService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should list contacts', () => {
    let result: Contact[] = [];
    service.getContacts().subscribe(res => (result = res));

    const req = httpMock.expectOne(`${environment.apiUrl}/contacts`);
    expect(req.request.method).toBe('GET');
    req.flush([mockContact]);

    expect(result.length).toBe(1);
    expect(result[0].username).toBe('bob');
  });

  it('should add a contact and trim nickname', () => {
    let result: Contact | undefined;
    service.addContact({ contactUserId: 2, nickname: '  Bobby  ' }).subscribe(res => (result = res));

    const req = httpMock.expectOne(`${environment.apiUrl}/contacts`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ contactUserId: 2, nickname: 'Bobby' });
    req.flush(mockContact);

    expect(result?.nickname).toBe('Bobby');
  });

  it('should omit blank nickname when adding a contact', () => {
    service.addContact({ contactUserId: 2, nickname: '   ' }).subscribe();

    const req = httpMock.expectOne(`${environment.apiUrl}/contacts`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ contactUserId: 2 });
    req.flush({ ...mockContact, nickname: null });
  });

  it('should remove a contact', () => {
    service.removeContact(2).subscribe();

    const req = httpMock.expectOne(`${environment.apiUrl}/contacts/2`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
  });
});
