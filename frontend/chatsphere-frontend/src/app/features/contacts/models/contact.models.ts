export interface Contact {
  id: number;
  contactUserId: number;
  username: string;
  displayName: string;
  profilePicture: string | null;
  nickname: string | null;
  createdAt: string;
}

export interface AddContactRequest {
  contactUserId: number;
  nickname?: string;
}
