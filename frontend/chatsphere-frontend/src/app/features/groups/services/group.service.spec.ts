import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { environment } from '../../../../environments/environment';
import { GroupDetails } from '../models/group.models';
import { GroupService } from './group.service';

describe('GroupService', () => {
  let service: GroupService;
  let httpMock: HttpTestingController;

  const mockGroup: GroupDetails = {
    id: 100,
    name: 'Core Team',
    type: 'GROUP',
    createdById: 1,
    memberCount: 2,
    members: [
      {
        userId: 1,
        username: 'alice',
        displayName: 'Alice',
        profilePicture: null,
        role: 'ADMIN',
        joinedAt: '2026-01-01T10:00:00'
      },
      {
        userId: 2,
        username: 'bob',
        displayName: 'Bob',
        profilePicture: null,
        role: 'MEMBER',
        joinedAt: '2026-01-01T10:05:00'
      }
    ],
    createdAt: '2026-01-01T10:00:00',
    updatedAt: '2026-01-01T10:05:00'
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });

    service = TestBed.inject(GroupService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create a group', () => {
    let result: GroupDetails | undefined;
    service.createGroup({ name: 'Core Team', memberIds: [2] }).subscribe(res => (result = res));

    const req = httpMock.expectOne(`${environment.apiUrl}/groups`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ name: 'Core Team', memberIds: [2] });
    req.flush(mockGroup);

    expect(result?.id).toBe(100);
    expect(result?.name).toBe('Core Team');
  });

  it('should fetch group details', () => {
    let result: GroupDetails | undefined;
    service.getGroupDetails(100).subscribe(res => (result = res));

    const req = httpMock.expectOne(`${environment.apiUrl}/groups/100`);
    expect(req.request.method).toBe('GET');
    req.flush(mockGroup);

    expect(result?.memberCount).toBe(2);
  });

  it('should rename a group', () => {
    service.updateGroup(100, { name: 'Engineering' }).subscribe();

    const req = httpMock.expectOne(`${environment.apiUrl}/groups/100`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ name: 'Engineering' });
    req.flush({ ...mockGroup, name: 'Engineering' });
  });

  it('should add members to a group', () => {
    service.addMembers(100, [3, 4]).subscribe();

    const req = httpMock.expectOne(`${environment.apiUrl}/groups/100/members`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ memberIds: [3, 4] });
    req.flush(mockGroup);
  });

  it('should remove a member or leave a group', () => {
    service.removeMember(100, 2).subscribe();

    const req = httpMock.expectOne(`${environment.apiUrl}/groups/100/members/2`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
  });

  it('should update a member role via PATCH', () => {
    service.updateMemberRole(100, 2, 'ADMIN').subscribe();

    const req = httpMock.expectOne(`${environment.apiUrl}/groups/100/members/2/role`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ role: 'ADMIN' });
    req.flush(mockGroup);
  });
});
