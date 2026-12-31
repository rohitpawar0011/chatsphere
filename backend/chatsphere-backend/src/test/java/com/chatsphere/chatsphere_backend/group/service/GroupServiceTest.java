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
import com.chatsphere.chatsphere_backend.group.dto.UpdateGroupRequest;
import com.chatsphere.chatsphere_backend.notification.service.NotificationService;
import com.chatsphere.chatsphere_backend.user.entity.User;
import com.chatsphere.chatsphere_backend.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class GroupServiceTest {

    @Mock private ConversationService conversationService;
    @Mock private ConversationRepository conversationRepository;
    @Mock private ConversationMemberRepository conversationMemberRepository;
    @Mock private UserRepository userRepository;
    @Mock private NotificationService notificationService;

    @InjectMocks
    private GroupService groupService;

    private User alice;
    private User bob;
    private User carol;
    private Conversation group;
    private ConversationMember aliceAdmin;
    private ConversationMember bobMember;

    @BeforeEach
    void setUp() {
        alice = User.builder()
                .id(1L)
                .username("alice")
                .email("alice@example.com")
                .displayName("Alice")
                .build();

        bob = User.builder()
                .id(2L)
                .username("bob")
                .email("bob@example.com")
                .displayName("Bob")
                .build();

        carol = User.builder()
                .id(3L)
                .username("carol")
                .email("carol@example.com")
                .displayName("Carol")
                .build();

        group = Conversation.builder()
                .id(100L)
                .name("Core Team")
                .type(ConversationType.GROUP)
                .createdBy(alice)
                .createdAt(LocalDateTime.of(2026, 1, 1, 9, 0))
                .updatedAt(LocalDateTime.of(2026, 1, 1, 9, 0))
                .build();

        aliceAdmin = ConversationMember.builder()
                .id(10L)
                .conversation(group)
                .user(alice)
                .role("ADMIN")
                .joinedAt(LocalDateTime.of(2026, 1, 1, 9, 0))
                .build();

        bobMember = ConversationMember.builder()
                .id(11L)
                .conversation(group)
                .user(bob)
                .role("MEMBER")
                .joinedAt(LocalDateTime.of(2026, 1, 1, 9, 5))
                .build();
    }

    @Test
    void createGroup_delegatesToConversationServiceAndReturnsDetails() {
        CreateGroupRequest request = new CreateGroupRequest("Core Team", List.of(2L));
        ConversationResponse created = ConversationResponse.builder()
                .id(100L)
                .name("Core Team")
                .type(ConversationType.GROUP)
                .createdById(1L)
                .memberIds(List.of(1L, 2L))
                .build();

        when(conversationService.createGroupConversation("alice@example.com", "Core Team", List.of(2L)))
                .thenReturn(created);
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
        when(conversationRepository.findById(100L)).thenReturn(Optional.of(group));
        when(conversationMemberRepository.findByConversationIdAndUserId(100L, 1L))
                .thenReturn(Optional.of(aliceAdmin));
        when(conversationMemberRepository.findByConversationId(100L))
                .thenReturn(List.of(bobMember, aliceAdmin));

        GroupDetailsResponse details = groupService.createGroup("alice@example.com", request);

        assertEquals(100L, details.getId());
        assertEquals("Core Team", details.getName());
        assertEquals(2, details.getMemberCount());
        assertEquals("ADMIN", details.getMembers().get(0).getRole());
        assertEquals(1L, details.getMembers().get(0).getUserId());
        assertEquals("MEMBER", details.getMembers().get(1).getRole());
    }

    @Test
    void getGroupDetails_throwsForbiddenForNonMember() {
        when(userRepository.findByEmail("carol@example.com")).thenReturn(Optional.of(carol));
        when(conversationRepository.findById(100L)).thenReturn(Optional.of(group));
        when(conversationMemberRepository.findByConversationIdAndUserId(100L, 3L))
                .thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> groupService.getGroupDetails(100L, "carol@example.com")
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
    }

    @Test
    void getGroupDetails_throwsBadRequestForPrivateConversation() {
        Conversation privateConv = Conversation.builder()
                .id(50L)
                .type(ConversationType.PRIVATE)
                .createdBy(alice)
                .build();

        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
        when(conversationRepository.findById(50L)).thenReturn(Optional.of(privateConv));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> groupService.getGroupDetails(50L, "alice@example.com")
        );
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void updateGroup_allowsAdminToRenameGroup() {
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
        when(conversationRepository.findById(100L)).thenReturn(Optional.of(group));
        when(conversationMemberRepository.findByConversationIdAndUserId(100L, 1L))
                .thenReturn(Optional.of(aliceAdmin));
        when(conversationRepository.save(any(Conversation.class))).thenAnswer(inv -> inv.getArgument(0));
        when(conversationMemberRepository.findByConversationId(100L))
                .thenReturn(List.of(aliceAdmin, bobMember));

        GroupDetailsResponse updated = groupService.updateGroup(
                100L,
                "alice@example.com",
                new UpdateGroupRequest("  New Team Name  ")
        );

        assertEquals("New Team Name", updated.getName());
        verify(conversationRepository).save(group);
    }

    @Test
    void updateGroup_rejectsNonAdmin() {
        when(userRepository.findByEmail("bob@example.com")).thenReturn(Optional.of(bob));
        when(conversationRepository.findById(100L)).thenReturn(Optional.of(group));
        when(conversationMemberRepository.findByConversationIdAndUserId(100L, 2L))
                .thenReturn(Optional.of(bobMember));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> groupService.updateGroup(100L, "bob@example.com", new UpdateGroupRequest("Hacked"))
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        verify(conversationRepository, never()).save(any());
    }

    @Test
    void addMembers_allowsAdminAndSkipsExistingMembers() {
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
        when(conversationRepository.findById(100L)).thenReturn(Optional.of(group));
        when(conversationMemberRepository.findByConversationIdAndUserId(100L, 1L))
                .thenReturn(Optional.of(aliceAdmin));
        when(conversationMemberRepository.findByConversationId(100L))
                .thenReturn(List.of(aliceAdmin, bobMember))
                .thenReturn(List.of(
                        aliceAdmin,
                        bobMember,
                        ConversationMember.builder()
                                .id(12L)
                                .conversation(group)
                                .user(carol)
                                .role("MEMBER")
                                .build()
                ));
        when(userRepository.findAllById(Set.of(3L))).thenReturn(List.of(carol));

        GroupDetailsResponse details = groupService.addMembers(
                100L,
                "alice@example.com",
                new AddMembersRequest(List.of(2L, 3L, 3L))
        );

        assertEquals(3, details.getMemberCount());
        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<ConversationMember>> captor = ArgumentCaptor.forClass(List.class);
        verify(conversationMemberRepository).saveAll(captor.capture());
        assertEquals(1, captor.getValue().size());
        assertEquals(3L, captor.getValue().get(0).getUser().getId());
        assertEquals("MEMBER", captor.getValue().get(0).getRole());
        verify(notificationService).notifyGroupInvite(carol, "Core Team", 100L, "Alice");
    }

    @Test
    void addMembers_rejectsNonAdmin() {
        when(userRepository.findByEmail("bob@example.com")).thenReturn(Optional.of(bob));
        when(conversationRepository.findById(100L)).thenReturn(Optional.of(group));
        when(conversationMemberRepository.findByConversationIdAndUserId(100L, 2L))
                .thenReturn(Optional.of(bobMember));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> groupService.addMembers(100L, "bob@example.com", new AddMembersRequest(List.of(3L)))
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        verify(conversationMemberRepository, never()).saveAll(any());
    }

    @Test
    void addMembers_throwsNotFoundWhenUserMissing() {
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
        when(conversationRepository.findById(100L)).thenReturn(Optional.of(group));
        when(conversationMemberRepository.findByConversationIdAndUserId(100L, 1L))
                .thenReturn(Optional.of(aliceAdmin));
        when(conversationMemberRepository.findByConversationId(100L))
                .thenReturn(List.of(aliceAdmin, bobMember));
        when(userRepository.findAllById(Set.of(999L))).thenReturn(List.of());

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> groupService.addMembers(100L, "alice@example.com", new AddMembersRequest(List.of(999L)))
        );
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    @Test
    void removeOrLeaveMember_allowsAdminToRemoveOtherMember() {
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
        when(conversationRepository.findById(100L)).thenReturn(Optional.of(group));
        when(conversationMemberRepository.findByConversationIdAndUserId(100L, 1L))
                .thenReturn(Optional.of(aliceAdmin));
        when(conversationMemberRepository.findByConversationIdAndUserId(100L, 2L))
                .thenReturn(Optional.of(bobMember));

        groupService.removeOrLeaveMember(100L, 2L, "alice@example.com");

        verify(conversationMemberRepository).delete(bobMember);
        verify(conversationRepository).save(group);
    }

    @Test
    void removeOrLeaveMember_rejectsNonAdminRemovingOtherMember() {
        when(userRepository.findByEmail("bob@example.com")).thenReturn(Optional.of(bob));
        when(conversationRepository.findById(100L)).thenReturn(Optional.of(group));
        when(conversationMemberRepository.findByConversationIdAndUserId(100L, 2L))
                .thenReturn(Optional.of(bobMember));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> groupService.removeOrLeaveMember(100L, 1L, "bob@example.com")
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        verify(conversationMemberRepository, never()).delete(any());
    }

    @Test
    void removeOrLeaveMember_allowsMemberToLeaveGroup() {
        when(userRepository.findByEmail("bob@example.com")).thenReturn(Optional.of(bob));
        when(conversationRepository.findById(100L)).thenReturn(Optional.of(group));
        when(conversationMemberRepository.findByConversationIdAndUserId(100L, 2L))
                .thenReturn(Optional.of(bobMember));

        groupService.removeOrLeaveMember(100L, 2L, "bob@example.com");

        verify(conversationMemberRepository).delete(bobMember);
        verify(conversationMemberRepository, never()).save(any());
    }

    @Test
    void removeOrLeaveMember_lastAdminLeavingPromotesOldestRemainingMember() {
        ConversationMember carolMember = ConversationMember.builder()
                .id(12L)
                .conversation(group)
                .user(carol)
                .role("MEMBER")
                .joinedAt(LocalDateTime.of(2026, 1, 1, 9, 10))
                .build();

        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
        when(conversationRepository.findById(100L)).thenReturn(Optional.of(group));
        when(conversationMemberRepository.findByConversationIdAndUserId(100L, 1L))
                .thenReturn(Optional.of(aliceAdmin));
        when(conversationMemberRepository.findByConversationId(100L))
                .thenReturn(List.of(carolMember, bobMember));

        groupService.removeOrLeaveMember(100L, 1L, "alice@example.com");

        verify(conversationMemberRepository).delete(aliceAdmin);
        assertEquals("ADMIN", bobMember.getRole());
        verify(conversationMemberRepository).save(bobMember);
    }

    @Test
    void updateMemberRole_allowsAdminToPromoteAndDemote() {
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
        when(conversationRepository.findById(100L)).thenReturn(Optional.of(group));
        when(conversationMemberRepository.findByConversationIdAndUserId(100L, 1L))
                .thenReturn(Optional.of(aliceAdmin));
        when(conversationMemberRepository.findByConversationIdAndUserId(100L, 2L))
                .thenReturn(Optional.of(bobMember));
        when(conversationMemberRepository.findByConversationId(100L))
                .thenReturn(List.of(aliceAdmin, bobMember));

        GroupDetailsResponse promoted = groupService.updateMemberRole(
                100L, 2L, "alice@example.com", "admin"
        );
        assertEquals("ADMIN", bobMember.getRole());
        assertEquals(2, promoted.getMemberCount());

        // Demoting Bob back to MEMBER succeeds because Alice is still an admin
        groupService.updateMemberRole(100L, 2L, "alice@example.com", "MEMBER");
        assertEquals("MEMBER", bobMember.getRole());
    }

    @Test
    void updateMemberRole_rejectsNonAdmin() {
        when(userRepository.findByEmail("bob@example.com")).thenReturn(Optional.of(bob));
        when(conversationRepository.findById(100L)).thenReturn(Optional.of(group));
        when(conversationMemberRepository.findByConversationIdAndUserId(100L, 2L))
                .thenReturn(Optional.of(bobMember));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> groupService.updateMemberRole(100L, 1L, "bob@example.com", "MEMBER")
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
    }

    @Test
    void updateMemberRole_rejectsDemotingLastAdmin() {
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
        when(conversationRepository.findById(100L)).thenReturn(Optional.of(group));
        when(conversationMemberRepository.findByConversationIdAndUserId(100L, 1L))
                .thenReturn(Optional.of(aliceAdmin));
        when(conversationMemberRepository.findByConversationId(100L))
                .thenReturn(List.of(aliceAdmin, bobMember));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> groupService.updateMemberRole(100L, 1L, "alice@example.com", "MEMBER")
        );
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertEquals("ADMIN", aliceAdmin.getRole());
    }
}
