export type GroupRole = 'ADMIN' | 'MEMBER';

export interface GroupMember {
  userId: number;
  username: string;
  displayName: string;
  profilePicture: string | null;
  role: GroupRole;
  joinedAt: string;
}

export interface GroupDetails {
  id: number;
  name: string;
  type: 'GROUP';
  createdById: number;
  memberCount: number;
  members: GroupMember[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateGroupRequest {
  name: string;
  memberIds: number[];
}

export interface UpdateGroupRequest {
  name: string;
}

export interface AddMembersRequest {
  memberIds: number[];
}

export interface UpdateMemberRoleRequest {
  role: GroupRole;
}
