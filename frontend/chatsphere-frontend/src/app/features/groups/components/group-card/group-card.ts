import { Component, input, output } from '@angular/core';
import { LucideUsers } from '@lucide/angular';

import { Avatar } from '../../../../shared/components/avatar/avatar';
import { RelativeTimePipe } from '../../../../shared/pipes/relative-time-pipe';
import { Conversation } from '../../../chat/models/chat.models';

@Component({
  selector: 'app-group-card',
  standalone: true,
  imports: [Avatar, RelativeTimePipe, LucideUsers],
  templateUrl: './group-card.html',
  styleUrl: './group-card.css'
})
export class GroupCard {
  readonly group = input.required<Conversation>();
  readonly opened = output<string>();
}
