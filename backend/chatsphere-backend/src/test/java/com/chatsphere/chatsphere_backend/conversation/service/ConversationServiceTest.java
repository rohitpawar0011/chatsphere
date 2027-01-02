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
class ConversationServiceTest {

    @Mock private ConversationRepository conversationRepository;
    @Mock private ConversationMemberRepository conversationMemberRepository;
    @Mock private UserRepository userRepository;
    @Mock private PresenceService presenceService;

    @InjectMocks
    private ConversationService conversationService;

    private User alice;
    private User bob;
    private User carol;

    @BeforeEach
    void setUp() {
        alice = User.builder().id(1L).email("alice@example.com").displayName("Alice").build();
        bob = User.builder().id(2L).email("bob@example.com").displayName("Bob").build();
        carol = User.builder().id(3L).email("carol@example.com").displayName("Carol").build();
    }

    @Test
    void createPrivateConversation_returnsExistingConversationWithoutDuplicating() {
        Conversation existing = Conversation.builder()
                .id(10L)
                .type(ConversationType.PRIVATE)
                .createdBy(alice)
                .createdAt(LocalDateTime.now())
                .updatedAt(LocalDateTime.now())
                .build();

        ConversationMember aliceMember = ConversationMember.builder().conversation(existing).user(alice).build();
        ConversationMember bobMember = ConversationMember.builder().conversation(existing).user(bob).build();

        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
        when(userRepository.findById(2L)).thenReturn(Optional.of(bob));
        when(conversationMemberRepository.findByUserId(1L)).thenReturn(List.of(aliceMember));
        when(conversationMemberRepository.findByConversationId(10L)).thenReturn(List.of(aliceMember, bobMember));
        when(presenceService.isOnline(2L)).thenReturn(true);

        ConversationResponse response = conversationService.createPrivateConversation("alice@example.com", 2L);

        assertEquals(10L, response.getId());
        assertEquals("Bob", response.getName());
        assertTrue(response.isOnline());
        verify(conversationRepository, never()).save(any());
    }

    @Test
    void createPrivateConversation_rejectsSelfChat() {
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
        when(userRepository.findById(1L)).thenReturn(Optional.of(alice));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> conversationService.createPrivateConversation("alice@example.com", 1L)
        );
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void createGroupConversation_assignsCreatorAsAdminAndDeduplicatesMembers() {
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
        when(userRepository.findAllById(Set.of(2L, 3L, 1L))).thenReturn(List.of(alice, bob, carol));
        when(conversationRepository.save(any(Conversation.class))).thenAnswer(inv -> {
            Conversation c = inv.getArgument(0);
            c.setId(99L);
            return c;
        });
        when(conversationMemberRepository.findByConversationId(99L)).thenReturn(List.of(
                ConversationMember.builder().user(alice).role("ADMIN").build(),
                ConversationMember.builder().user(bob).role("MEMBER").build(),
                ConversationMember.builder().user(carol).role("MEMBER").build()
        ));

        ConversationResponse response = conversationService.createGroupConversation(
                "alice@example.com",
                "  Dev Team  ",
                List.of(2L, 2L, 3L)
        );

        assertEquals(99L, response.getId());
        assertEquals("Dev Team", response.getName());
        assertEquals(ConversationType.GROUP, response.getType());

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<ConversationMember>> captor = ArgumentCaptor.forClass(List.class);
        verify(conversationMemberRepository).saveAll(captor.capture());
        assertEquals(3, captor.getValue().size());
        assertTrue(captor.getValue().stream()
                .anyMatch(m -> m.getUser().getId().equals(1L) && "ADMIN".equals(m.getRole())));
    }

    @Test
    void isMember_checksMembershipAndThrowsNotFoundForMissingConversation() {
        when(conversationRepository.existsById(10L)).thenReturn(true);
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
        when(conversationMemberRepository.existsByConversationIdAndUserId(10L, 1L)).thenReturn(true);

        assertTrue(conversationService.isMember(10L, "alice@example.com"));

        when(conversationRepository.existsById(999L)).thenReturn(false);
        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> conversationService.isMember(999L, "alice@example.com")
        );
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }
}
