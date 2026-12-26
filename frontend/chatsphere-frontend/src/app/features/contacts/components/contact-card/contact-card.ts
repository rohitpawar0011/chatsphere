import { Component, input, output } from '@angular/core';
import { LucideMessageCircle, LucideTrash } from '@lucide/angular';

import { Avatar } from '../../../../shared/components/avatar/avatar';
import { Contact } from '../../models/contact.models';

@Component({
  selector: 'app-contact-card',
  standalone: true,
  imports: [Avatar, LucideMessageCircle, LucideTrash],
  templateUrl: './contact-card.html',
  styleUrl: './contact-card.css'
})
export class ContactCard {
  readonly contact = input.required<Contact>();
  readonly messaging = input(false);
  readonly removing = input(false);

  readonly messageClicked = output<Contact>();
  readonly removeClicked = output<Contact>();
}
