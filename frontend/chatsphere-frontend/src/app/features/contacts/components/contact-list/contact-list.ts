import { Component, input, output } from '@angular/core';
import { LucideUsers } from '@lucide/angular';

import { Contact } from '../../models/contact.models';
import { ContactCard } from '../contact-card/contact-card';

@Component({
  selector: 'app-contact-list',
  standalone: true,
  imports: [ContactCard, LucideUsers],
  templateUrl: './contact-list.html',
  styleUrl: './contact-list.css'
})
export class ContactList {
  readonly contacts = input.required<Contact[]>();
  readonly loading = input(false);
  readonly messagingUserId = input<number | null>(null);
  readonly removingUserId = input<number | null>(null);

  readonly messageClicked = output<Contact>();
  readonly removeClicked = output<Contact>();
}
