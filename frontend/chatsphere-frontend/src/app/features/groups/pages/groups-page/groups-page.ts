import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucidePlus } from '@lucide/angular';

import { ChatService } from '../../../chat/services/chat';
import { CreateGroupModal } from '../../components/create-group-modal/create-group-modal';
import { GroupList } from '../../components/group-list/group-list';

@Component({
  selector: 'app-groups-page',
  standalone: true,
  imports: [
    RouterLink,
    LucidePlus,
    GroupList,
    CreateGroupModal
  ],
  templateUrl: './groups-page.html',
  styleUrl: './groups-page.css'
})
export class GroupsPage {

  protected readonly chatService = inject(ChatService);
  private readonly router = inject(Router);

  protected readonly isCreateModalOpen = signal(false);

  openCreateModal(): void {
    this.isCreateModalOpen.set(true);
  }

  closeCreateModal(): void {
    this.isCreateModalOpen.set(false);
  }

  openGroupChat(groupId: string): void {
    this.chatService.selectConversation(groupId);
    this.router.navigate(['/chat']);
  }
}
