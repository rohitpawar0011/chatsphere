package com.chatsphere.chatsphere_backend.message.service;

import com.chatsphere.chatsphere_backend.conversation.entity.Conversation;
import com.chatsphere.chatsphere_backend.conversation.entity.ConversationMember;
import com.chatsphere.chatsphere_backend.conversation.repository.ConversationMemberRepository;
import com.chatsphere.chatsphere_backend.conversation.repository.ConversationRepository;
import com.chatsphere.chatsphere_backend.message.dto.MessageReceiptResponse;
import com.chatsphere.chatsphere_backend.message.dto.MessageResponse;
import com.chatsphere.chatsphere_backend.message.entity.Message;
import com.chatsphere.chatsphere_backend.message.entity.MessageReceipt;
import com.chatsphere.chatsphere_backend.message.repository.MessageAttachmentRepository;
import com.chatsphere.chatsphere_backend.message.repository.MessageReceiptRepository;
import com.chatsphere.chatsphere_backend.message.repository.MessageRepository;
import com.chatsphere.chatsphere_backend.user.entity.User;
import com.chatsphere.chatsphere_backend.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class MessageServiceTest {

    @Mock private MessageRepository messageRepository;
    @Mock private MessageAttachmentRepository messageAttachmentRepository;
    @Mock private MessageReceiptRepository messageReceiptRepository;
    @Mock private ConversationRepository conversationRepository;
    @Mock private ConversationMemberRepository conversationMemberRepository;
    @Mock private UserRepository userRepository;

    @InjectMocks
    private MessageService messageService;

    @Test
    void acknowledgeDelivery_isIdempotent() {
        User recipient = User.builder().id(2L).email("bob@example.com").displayName("Bob").build();
        User sender = User.builder().id(1L).email("alice@example.com").displayName("Alice").build();
        Conversation conv = Conversation.builder().id(10L).build();
        Message message = Message.builder()
                .id(100L)
                .content("Hello")
                .sender(sender)
                .conversation(conv)
                .createdAt(LocalDateTime.now())
                .updatedAt(LocalDateTime.now())
                .build();
        MessageReceipt receipt = MessageReceipt.builder()
                .id(1L)
                .message(message)
                .recipient(recipient)
                .build();

        when(userRepository.findByEmail("bob@example.com")).thenReturn(Optional.of(recipient));
        when(messageReceiptRepository.findByMessageIdAndRecipientId(100L, 2L))
                .thenReturn(Optional.of(receipt));
        when(messageReceiptRepository.findByMessageId(100L)).thenReturn(List.of(receipt));

        Optional<MessageReceiptResponse> first =
                messageService.acknowledgeDelivery("bob@example.com", 100L);
        assertTrue(first.isPresent());
        assertEquals("delivered", first.get().getStatus());
        assertNotNull(first.get().getDeliveredAt());

        // Second call returns empty (no duplicate broadcast)
        Optional<MessageReceiptResponse> second =
                messageService.acknowledgeDelivery("bob@example.com", 100L);
        assertTrue(second.isEmpty());
        verify(messageReceiptRepository, times(1)).save(receipt);
    }

    @Test
    void acknowledgeRead_setsDeliveredAndReadAndUpdatesLastReadAt() {
        User recipient = User.builder().id(2L).email("bob@example.com").displayName("Bob").build();
        User sender = User.builder().id(1L).email("alice@example.com").displayName("Alice").build();
        Conversation conv = Conversation.builder().id(10L).build();
        LocalDateTime sentAt = LocalDateTime.of(2026, 1, 1, 10, 0);
        Message message = Message.builder()
                .id(100L)
                .content("Hello")
                .sender(sender)
                .conversation(conv)
                .createdAt(sentAt)
                .updatedAt(sentAt)
                .build();
        MessageReceipt receipt = MessageReceipt.builder()
                .id(1L)
                .message(message)
                .recipient(recipient)
                .build();
        ConversationMember member = ConversationMember.builder()
                .id(5L)
                .conversation(conv)
                .user(recipient)
                .build();

        when(userRepository.findByEmail("bob@example.com")).thenReturn(Optional.of(recipient));
        when(messageReceiptRepository.findByMessageIdAndRecipientId(100L, 2L))
                .thenReturn(Optional.of(receipt));
        when(conversationMemberRepository.findByConversationIdAndUserId(10L, 2L))
                .thenReturn(Optional.of(member));
        when(messageReceiptRepository.findByMessageId(100L)).thenReturn(List.of(receipt));

        Optional<MessageReceiptResponse> result =
                messageService.acknowledgeRead("bob@example.com", 100L);

        assertTrue(result.isPresent());
        assertEquals("read", result.get().getStatus());
        assertNotNull(receipt.getDeliveredAt());
        assertNotNull(receipt.getReadAt());
        assertEquals(sentAt, member.getLastReadAt());
        verify(conversationMemberRepository).save(member);

        // Calling again should be a no-op
        assertTrue(messageService.acknowledgeRead("bob@example.com", 100L).isEmpty());
    }

    @Test
    void deleteMessage_softDeletesAndMasksContent() {
        User sender = User.builder().id(1L).email("alice@example.com").displayName("Alice").build();
        Conversation conv = Conversation.builder().id(10L).build();
        LocalDateTime now = LocalDateTime.now();
        Message message = Message.builder()
                .id(100L)
                .content("Secret")
                .sender(sender)
                .conversation(conv)
                .createdAt(now)
                .updatedAt(now)
                .deleted(false)
                .build();

        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(sender));
        when(messageRepository.findById(100L)).thenReturn(Optional.of(message));
        when(messageRepository.saveAndFlush(any(Message.class))).thenAnswer(inv -> inv.getArgument(0));
        when(messageReceiptRepository.findByMessageId(100L)).thenReturn(List.of());

        MessageResponse response = messageService.deleteMessage("alice@example.com", 100L);

        assertTrue(message.isDeleted());
        assertTrue(response.isDeleted());
        assertEquals("", response.getContent());
    }
}
