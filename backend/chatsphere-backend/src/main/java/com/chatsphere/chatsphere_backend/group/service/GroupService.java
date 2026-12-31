package com.chatsphere.chatsphere_backend.group.service;

import com.chatsphere.chatsphere_backend.conversation.dto.ConversationResponse;
import com.chatsphere.chatsphere_backend.conversation.entity.Conversation;
import com.chatsphere.chatsphere_backend.conversation.entity.ConversationMember;
import com.chatsphere.chatsphere_backend.conversation.entity.ConversationType;
import com.chatsphere.chatsphere_backend.conversation.repository.ConversationMemberRepository;
import com.chatsphere.chatsphere_backend.conversation.repository.ConversationRepository;
import com.chatsphere.chatsphere_backend.conversation.service.ConversationService;
import com.chatsphere.chatsphere_backend.group.dto.AddMembersRequest;
import com.chatsphere.chatsphere_backend.group.dto.CreateGroupRequest;
import com.chatsphere.chatsphere_backend.group.dto.GroupDetailsResponse;
import com.chatsphere.chatsphere_backend.group.dto.GroupMemberResponse;
import com.chatsphere.chatsphere_backend.group.dto.UpdateGroupRequest;
import com.chatsphere.chatsphere_backend.notification.service.NotificationService;
import com.chatsphere.chatsphere_backend.user.entity.User;
import com.chatsphere.chatsphere_backend.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class GroupService {

    public static final String ROLE_ADMIN = "ADMIN";
    public static final String ROLE_MEMBER = "MEMBER";

    private final ConversationService conversationService;
    private final ConversationRepository conversationRepository;
    private final ConversationMemberRepository conversationMemberRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;

    // Create a group conversation with the creator assigned as ADMIN
    public GroupDetailsResponse createGroup(
            String currentUserEmail,
            CreateGroupRequest request
    ) {
        ConversationResponse created = conversationService.createGroupConversation(
                currentUserEmail,
                request.getName(),
                request.getMemberIds()
        );

        return getGroupDetails(created.getId(), currentUserEmail);
    }

    // Fetch group details and member list (requester must be a member)
    @Transactional(readOnly = true)
    public GroupDetailsResponse getGroupDetails(
            Long groupId,
            String currentUserEmail
    ) {
        User currentUser = getUserByEmail(currentUserEmail);
        Conversation group = getGroupConversation(groupId);

        requireMembership(groupId, currentUser.getId());

        return toDetailsResponse(group);
    }

    // Update group name / info (admin-only)
    public GroupDetailsResponse updateGroup(
            Long groupId,
            String currentUserEmail,
            UpdateGroupRequest request
    ) {
        User currentUser = getUserByEmail(currentUserEmail);
        Conversation group = getGroupConversation(groupId);

        requireAdmin(groupId, currentUser.getId());

        String name = request.getName() == null ? "" : request.getName().trim();
        if (name.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Group name is required"
            );
        }
        if (name.length() > 100) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Group name cannot exceed 100 characters"
            );
        }

        group.setName(name);
        group.setUpdatedAt(LocalDateTime.now());
        Conversation saved = conversationRepository.save(group);

        return toDetailsResponse(saved);
    }

    // Add one or more members to a group (admin-only)
    public GroupDetailsResponse addMembers(
            Long groupId,
            String currentUserEmail,
            AddMembersRequest request
    ) {
        User currentUser = getUserByEmail(currentUserEmail);
        Conversation group = getGroupConversation(groupId);

        requireAdmin(groupId, currentUser.getId());

        if (request.getMemberIds() == null || request.getMemberIds().isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "At least one member ID is required"
            );
        }

        Set<Long> requestedIds = new LinkedHashSet<>();
        for (Long id : request.getMemberIds()) {
            if (id == null || id <= 0) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Member ID must be positive"
                );
            }
            requestedIds.add(id);
        }

        List<ConversationMember> existingMembers =
                conversationMemberRepository.findByConversationId(groupId);
        Set<Long> existingUserIds = existingMembers.stream()
                .map(member -> member.getUser().getId())
                .collect(Collectors.toSet());

        Set<Long> newMemberIds = requestedIds.stream()
                .filter(id -> !existingUserIds.contains(id))
                .collect(Collectors.toCollection(LinkedHashSet::new));

        if (!newMemberIds.isEmpty()) {
            List<User> usersToAdd = userRepository.findAllById(newMemberIds);
            if (usersToAdd.size() != newMemberIds.size()) {
                throw new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "One or more users were not found"
                );
            }

            List<ConversationMember> memberships = usersToAdd.stream()
                    .map(user -> ConversationMember.builder()
                            .conversation(group)
                            .user(user)
                            .role(ROLE_MEMBER)
                            .build())
                    .toList();

            conversationMemberRepository.saveAll(memberships);
            group.setUpdatedAt(LocalDateTime.now());
            conversationRepository.save(group);

            for (User addedUser : usersToAdd) {
                if (!addedUser.getId().equals(currentUser.getId())) {
                    notificationService.notifyGroupInvite(
                            addedUser,
                            group.getName(),
                            group.getId(),
                            currentUser.getDisplayName()
                    );
                }
            }
        }

        return toDetailsResponse(group);
    }

    // Remove a member (admin-only) or allow the current member to leave the group
    public void removeOrLeaveMember(
            Long groupId,
            Long targetUserId,
            String currentUserEmail
    ) {
        User currentUser = getUserByEmail(currentUserEmail);
        Conversation group = getGroupConversation(groupId);

        ConversationMember requesterMembership = requireMembership(groupId, currentUser.getId());

        if (currentUser.getId().equals(targetUserId)) {
            conversationMemberRepository.delete(requesterMembership);

            if (isAdmin(requesterMembership)) {
                ensureAdminExistsAfterLeave(groupId, currentUser.getId());
            }
        } else {
            if (!isAdmin(requesterMembership)) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Only group admins can remove members"
                );
            }

            ConversationMember targetMembership = conversationMemberRepository
                    .findByConversationIdAndUserId(groupId, targetUserId)
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND,
                            "Member not found in group"
                    ));

            conversationMemberRepository.delete(targetMembership);
        }

        group.setUpdatedAt(LocalDateTime.now());
        conversationRepository.save(group);
    }

    // Promote or demote a member between ADMIN and MEMBER (admin-only)
    public GroupDetailsResponse updateMemberRole(
            Long groupId,
            Long targetUserId,
            String currentUserEmail,
            String role
    ) {
        User currentUser = getUserByEmail(currentUserEmail);
        Conversation group = getGroupConversation(groupId);

        requireAdmin(groupId, currentUser.getId());

        String normalizedRole = normalizeRole(role);

        ConversationMember targetMembership = conversationMemberRepository
                .findByConversationIdAndUserId(groupId, targetUserId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Member not found in group"
                ));

        if (isAdmin(targetMembership) && ROLE_MEMBER.equals(normalizedRole)) {
            long adminCount = conversationMemberRepository.findByConversationId(groupId)
                    .stream()
                    .filter(this::isAdmin)
                    .count();

            if (adminCount <= 1) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Cannot demote the last admin of the group"
                );
            }
        }

        targetMembership.setRole(normalizedRole);
        conversationMemberRepository.save(targetMembership);

        group.setUpdatedAt(LocalDateTime.now());
        conversationRepository.save(group);

        return toDetailsResponse(group);
    }

    private void ensureAdminExistsAfterLeave(Long groupId, Long leavingUserId) {
        List<ConversationMember> remaining = conversationMemberRepository
                .findByConversationId(groupId)
                .stream()
                .filter(member -> !member.getUser().getId().equals(leavingUserId))
                .toList();

        if (remaining.isEmpty()) {
            return;
        }

        boolean hasOtherAdmin = remaining.stream().anyMatch(this::isAdmin);
        if (hasOtherAdmin) {
            return;
        }

        ConversationMember successor = remaining.stream()
                .min(Comparator
                        .comparing(ConversationMember::getJoinedAt, Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(ConversationMember::getId, Comparator.nullsLast(Comparator.naturalOrder())))
                .orElse(remaining.get(0));

        successor.setRole(ROLE_ADMIN);
        conversationMemberRepository.save(successor);
    }

    private String normalizeRole(String role) {
        if (role == null || role.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Role is required"
            );
        }

        String normalized = role.trim().toUpperCase(Locale.ROOT);
        if (!ROLE_ADMIN.equals(normalized) && !ROLE_MEMBER.equals(normalized)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Role must be ADMIN or MEMBER"
            );
        }
        return normalized;
    }

    private Conversation getGroupConversation(Long groupId) {
        Conversation conversation = conversationRepository.findById(groupId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Group not found"
                ));

        if (conversation.getType() != ConversationType.GROUP) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Conversation is not a group"
            );
        }

        return conversation;
    }

    private ConversationMember requireMembership(Long groupId, Long userId) {
        return conversationMemberRepository
                .findByConversationIdAndUserId(groupId, userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "You are not a member of this group"
                ));
    }

    private ConversationMember requireAdmin(Long groupId, Long userId) {
        ConversationMember membership = requireMembership(groupId, userId);
        if (!isAdmin(membership)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only group admins can perform this action"
            );
        }
        return membership;
    }

    private boolean isAdmin(ConversationMember membership) {
        return ROLE_ADMIN.equalsIgnoreCase(membership.getRole());
    }

    private User getUserByEmail(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));
    }

    private GroupDetailsResponse toDetailsResponse(Conversation group) {
        List<GroupMemberResponse> members = conversationMemberRepository
                .findByConversationId(group.getId())
                .stream()
                .sorted(Comparator
                        .comparing((ConversationMember m) -> !isAdmin(m))
                        .thenComparing(m -> safeLower(m.getUser().getDisplayName()))
                        .thenComparing(m -> safeLower(m.getUser().getUsername())))
                .map(this::toMemberResponse)
                .toList();

        return GroupDetailsResponse.builder()
                .id(group.getId())
                .name(group.getName())
                .type(group.getType())
                .createdById(group.getCreatedBy().getId())
                .memberCount(members.size())
                .members(members)
                .createdAt(group.getCreatedAt())
                .updatedAt(group.getUpdatedAt())
                .build();
    }

    private GroupMemberResponse toMemberResponse(ConversationMember member) {
        User user = member.getUser();
        return GroupMemberResponse.builder()
                .userId(user.getId())
                .username(user.getUsername())
                .displayName(user.getDisplayName())
                .profilePicture(user.getProfilePicture())
                .role(member.getRole())
                .joinedAt(member.getJoinedAt())
                .build();
    }

    private String safeLower(String value) {
        return value == null ? "" : value.toLowerCase(Locale.ROOT);
    }
}
