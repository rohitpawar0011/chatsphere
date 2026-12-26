import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Api } from '../../../core/services/api';
import { AddContactRequest, Contact } from '../models/contact.models';

@Injectable({
  providedIn: 'root'
})
export class ContactService {

  private readonly api = inject(Api);

  getContacts(): Observable<Contact[]> {
    return this.api.get<Contact[]>('contacts');
  }

  addContact(request: AddContactRequest): Observable<Contact> {
    const trimmedNickname = request.nickname?.trim();
    const payload: AddContactRequest = trimmedNickname
      ? { contactUserId: request.contactUserId, nickname: trimmedNickname }
      : { contactUserId: request.contactUserId };

    return this.api.post<Contact>('contacts', payload);
  }

  removeContact(contactUserId: number): Observable<void> {
    return this.api.delete<void>(`contacts/${contactUserId}`);
  }
}
