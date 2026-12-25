import { Component, input, output } from '@angular/core';
import { LucideUsers } from '@lucide/angular';

import { Conversation } from '../../../chat/models/chat.models';
import { GroupCard } from '../group-card/group-card';

@Component({
  selector: 'app-group-list',
  standalone: true,
  imports: [GroupCard, LucideUsers],
  templateUrl: './group-list.html',
  styleUrl: './group-list.css'
})
export class GroupList {
  readonly groups = input.required<Conversation[]>();
  readonly opened = output<string>();
  readonly createRequested = output<void>();
}
