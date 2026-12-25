import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Api } from '../../../core/services/api';
import {
  AddMembersRequest,
  CreateGroupRequest,
  GroupDetails,
  GroupRole,
  UpdateGroupRequest,
  UpdateMemberRoleRequest
} from '../models/group.models';

@Injectable({
  providedIn: 'root'
})
export class GroupService {

  private readonly api = inject(Api);

  createGroup(request: CreateGroupRequest): Observable<GroupDetails> {
    return this.api.post<GroupDetails>('groups', request);
  }

  getGroupDetails(groupId: string | number): Observable<GroupDetails> {
    return this.api.get<GroupDetails>(`groups/${groupId}`);
  }

  updateGroup(
    groupId: string | number,
    request: UpdateGroupRequest
  ): Observable<GroupDetails> {
    return this.api.put<GroupDetails>(`groups/${groupId}`, request);
  }

  addMembers(
    groupId: string | number,
    memberIds: number[]
  ): Observable<GroupDetails> {
    const body: AddMembersRequest = { memberIds };
    return this.api.post<GroupDetails>(`groups/${groupId}/members`, body);
  }

  removeMember(groupId: string | number, userId: number): Observable<void> {
    return this.api.delete<void>(`groups/${groupId}/members/${userId}`);
  }

  updateMemberRole(
    groupId: string | number,
    userId: number,
    role: GroupRole
  ): Observable<GroupDetails> {
    const body: UpdateMemberRoleRequest = { role };
    return this.api.patch<GroupDetails>(
      `groups/${groupId}/members/${userId}/role`,
      body
    );
  }
}
