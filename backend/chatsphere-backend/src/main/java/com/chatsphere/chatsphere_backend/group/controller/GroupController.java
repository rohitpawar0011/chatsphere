package com.chatsphere.chatsphere_backend.group.controller;

import com.chatsphere.chatsphere_backend.group.dto.AddMembersRequest;
import com.chatsphere.chatsphere_backend.group.dto.CreateGroupRequest;
import com.chatsphere.chatsphere_backend.group.dto.GroupDetailsResponse;
import com.chatsphere.chatsphere_backend.group.dto.UpdateGroupRequest;
import com.chatsphere.chatsphere_backend.group.dto.UpdateMemberRoleRequest;
import com.chatsphere.chatsphere_backend.group.service.GroupService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/groups")
@RequiredArgsConstructor
public class GroupController {

    private final GroupService groupService;

    // Create a new group
    @PostMapping
    public ResponseEntity<GroupDetailsResponse> createGroup(
            @Valid @RequestBody CreateGroupRequest request,
            Authentication authentication
    ) {
        GroupDetailsResponse response = groupService.createGroup(
                authentication.getName(),
                request
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // Fetch group details and member list
    @GetMapping("/{groupId}")
    public ResponseEntity<GroupDetailsResponse> getGroupDetails(
            @PathVariable Long groupId,
            Authentication authentication
    ) {
        GroupDetailsResponse response = groupService.getGroupDetails(
                groupId,
                authentication.getName()
        );
        return ResponseEntity.ok(response);
    }

    // Rename or update group info (admin-only)
    @PutMapping("/{groupId}")
    public ResponseEntity<GroupDetailsResponse> updateGroup(
            @PathVariable Long groupId,
            @Valid @RequestBody UpdateGroupRequest request,
            Authentication authentication
    ) {
        GroupDetailsResponse response = groupService.updateGroup(
                groupId,
                authentication.getName(),
                request
        );
        return ResponseEntity.ok(response);
    }

    // Add members to a group (admin-only)
    @PostMapping("/{groupId}/members")
    public ResponseEntity<GroupDetailsResponse> addMembers(
            @PathVariable Long groupId,
            @Valid @RequestBody AddMembersRequest request,
            Authentication authentication
    ) {
        GroupDetailsResponse response = groupService.addMembers(
                groupId,
                authentication.getName(),
                request
        );
        return ResponseEntity.ok(response);
    }

    // Remove a member (admin-only) or leave the group (self)
    @DeleteMapping("/{groupId}/members/{userId}")
    public ResponseEntity<Void> removeOrLeaveMember(
            @PathVariable Long groupId,
            @PathVariable Long userId,
            Authentication authentication
    ) {
        groupService.removeOrLeaveMember(
                groupId,
                userId,
                authentication.getName()
        );
        return ResponseEntity.noContent().build();
    }

    // Promote or demote a member between ADMIN and MEMBER (admin-only)
    @PatchMapping("/{groupId}/members/{userId}/role")
    public ResponseEntity<GroupDetailsResponse> updateMemberRole(
            @PathVariable Long groupId,
            @PathVariable Long userId,
            @Valid @RequestBody UpdateMemberRoleRequest request,
            Authentication authentication
    ) {
        GroupDetailsResponse response = groupService.updateMemberRole(
                groupId,
                userId,
                authentication.getName(),
                request.getRole()
        );
        return ResponseEntity.ok(response);
    }
}
