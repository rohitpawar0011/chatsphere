
package com.chatsphere.chatsphere_backend.conversation.service;

import com.chatsphere.chatsphere_backend.conversation.dto.ConversationResponse;
import com.chatsphere.chatsphere_backend.conversation.entity.Conversation;
import com.chatsphere.chatsphere_backend.conversation.entity.ConversationMember;
import com.chatsphere.chatsphere_backend.conversation.entity.ConversationType;
import com.chatsphere.chatsphere_backend.conversation.repository.ConversationMemberRepository;
import com.chatsphere.chatsphere_backend.conversation.repository.ConversationRepository;
import com.chatsphere.chatsphere_backend.user.entity.User;
import com.chatsphere.chatsphere_backend.user.repository.UserRepository;
import com.chatsphere.chatsphere_backend.websocket.PresenceService;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Set;
import java.util.LinkedHashSet;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class ConversationService {

    private final ConversationRepository conversationRepository;
    private final ConversationMemberRepository conversationMemberRepository;
    private final UserRepository userRepository;
    private final PresenceService presenceService;

    // Create a private conversation
    public ConversationResponse createPrivateConversation(
            String currentUserEmail,
            Long recipientUserId) {

        User currentUser = getUserByEmail(currentUserEmail);

        User recipient = userRepository.findById(recipientUserId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Recipient user not found"
                ));

        if (currentUser.getId().equals(recipient.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "You cannot create a private conversation with yourself"
            );
        }

        Set<Long> expectedUserIds = Set.of(
                currentUser.getId(),
                recipient.getId()
        );

        List<ConversationMember> existingMemberships =
                conversationMemberRepository.findByUserId(currentUser.getId());

        for (ConversationMember membership : existingMemberships) {

            Conversation conversation = membership.getConversation();

            if (conversation.getType() != ConversationType.PRIVATE) {
                continue;
            }

            Set<Long> existingUserIds =
                    conversationMemberRepository
                            .findByConversationId(conversation.getId())
                            .stream()
                            .map(member -> member.getUser().getId())
                            .collect(Collectors.toSet());

            if (existingUserIds.equals(expectedUserIds)) {
                return toResponse(conversation, currentUserEmail);
            }
        }

        Conversation conversation = Conversation.builder()
                .type(ConversationType.PRIVATE)
                .createdBy(currentUser)
                .build();

        conversation = conversationRepository.save(conversation);

        conversationMemberRepository.saveAll(List.of(
                createMember(conversation, currentUser, "MEMBER"),
                createMember(conversation, recipient, "MEMBER")
        ));

        return toResponse(conversation, currentUserEmail);
    }

    // Create a group conversation
    public ConversationResponse createGroupConversation(
            String currentUserEmail,
            String name,
            List<Long> memberIds) {

        User currentUser = getUserByEmail(currentUserEmail);

        if (name == null || name.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Group name is required"
            );
        }

        Set<Long> uniqueMemberIds = new LinkedHashSet<>();

        if (memberIds != null) {
            uniqueMemberIds.addAll(memberIds);
        }

        uniqueMemberIds.add(currentUser.getId());

        if (uniqueMemberIds.size() < 2) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A group must have at least two members"
            );
        }

        List<User> users = userRepository.findAllById(uniqueMemberIds);

        if (users.size() != uniqueMemberIds.size()) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "One or more users were not found"
            );
        }

        Conversation conversation = Conversation.builder()
                .name(name.trim())
                .type(ConversationType.GROUP)
                .createdBy(currentUser)
                .build();

        final Conversation savedConversation =
                conversationRepository.save(conversation);

        List<ConversationMember> members = users.stream()
                .map(user -> createMember(
                        savedConversation,
                        user,
                        user.getId().equals(currentUser.getId())
                                ? "ADMIN"
                                : "MEMBER"
                ))
                .toList();

        conversationMemberRepository.saveAll(members);

        return toResponse(savedConversation, currentUserEmail);
    }

    // Retrieve all conversations belonging to a user
    @Transactional(readOnly = true)
    public List<ConversationResponse> getUserConversations(String userEmail) {

        User user = getUserByEmail(userEmail);

        return conversationMemberRepository.findByUserId(user.getId())
                .stream()
                .map(ConversationMember::getConversation)
                .map(conversation -> toResponse(conversation, userEmail))
                .toList();
    }

    // Check whether a user belongs to a conversation
    @Transactional(readOnly = true)
    public boolean isMember(Long conversationId, String userEmail) {

        if (!conversationRepository.existsById(conversationId)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Conversation not found"
            );
        }

        User user = getUserByEmail(userEmail);

        return conversationMemberRepository
                .existsByConversationIdAndUserId(
                        conversationId,
                        user.getId()
                );
    }

    // Convert entity into response DTO
    private ConversationResponse toResponse(
            Conversation conversation,
            String currentUserEmail) {

        List<ConversationMember> members =
                conversationMemberRepository.findByConversationId(
                        conversation.getId()
                );

        List<Long> memberIds = members.stream()
                .map(member -> member.getUser().getId())
                .toList();

        String conversationName = conversation.getName();
        String profilePicture = null;
        boolean online = false;
        java.time.LocalDateTime lastSeenAt = null;

        if (conversation.getType() == ConversationType.PRIVATE) {

            User otherUser = members.stream()
                    .map(ConversationMember::getUser)
                    .filter(user -> !user.getEmail().equals(currentUserEmail))
                    .findFirst()
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.INTERNAL_SERVER_ERROR,
                            "Private conversation participant not found"
                    ));

            conversationName = otherUser.getDisplayName();
            profilePicture = otherUser.getProfilePicture();
            online = presenceService.isOnline(otherUser.getId());
            lastSeenAt = otherUser.getLastSeenAt();
        }

        return ConversationResponse.builder()
                .id(conversation.getId())
                .name(conversationName)
                .type(conversation.getType())
                .createdById(conversation.getCreatedBy().getId())
                .memberIds(memberIds)
                .profilePicture(profilePicture)
                .online(online)
                .lastSeenAt(lastSeenAt)
                .createdAt(conversation.getCreatedAt())
                .updatedAt(conversation.getUpdatedAt())
                .build();
    }

    private User getUserByEmail(String email) {

        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));
    }

    private ConversationMember createMember(
            Conversation conversation,
            User user,
            String role) {

        return ConversationMember.builder()
                .conversation(conversation)
                .user(user)
                .role(role)
                .build();
    }
}
