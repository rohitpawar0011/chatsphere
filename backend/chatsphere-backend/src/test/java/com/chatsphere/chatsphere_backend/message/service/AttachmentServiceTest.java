package com.chatsphere.chatsphere_backend.message.service;

import com.chatsphere.chatsphere_backend.common.service.FileStorageService;
import com.chatsphere.chatsphere_backend.conversation.entity.Conversation;
import com.chatsphere.chatsphere_backend.conversation.entity.ConversationMember;
import com.chatsphere.chatsphere_backend.conversation.repository.ConversationMemberRepository;
import com.chatsphere.chatsphere_backend.conversation.repository.ConversationRepository;
import com.chatsphere.chatsphere_backend.message.dto.MessageResponse;
import com.chatsphere.chatsphere_backend.message.entity.Message;
import com.chatsphere.chatsphere_backend.message.entity.MessageAttachment;
import com.chatsphere.chatsphere_backend.message.repository.MessageAttachmentRepository;
import com.chatsphere.chatsphere_backend.message.repository.MessageReceiptRepository;
import com.chatsphere.chatsphere_backend.message.repository.MessageRepository;
import com.chatsphere.chatsphere_backend.user.entity.User;
import com.chatsphere.chatsphere_backend.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AttachmentServiceTest {

    @Mock private FileStorageService fileStorageService;
    @Mock private MessageRepository messageRepository;
    @Mock private MessageAttachmentRepository messageAttachmentRepository;
    @Mock private MessageReceiptRepository messageReceiptRepository;
    @Mock private ConversationRepository conversationRepository;
    @Mock private ConversationMemberRepository conversationMemberRepository;
    @Mock private UserRepository userRepository;

    @InjectMocks
    private AttachmentService attachmentService;

    private User alice;
    private User bob;
    private User carol;
    private Conversation conversation;

    @BeforeEach
    void setUp() {
        alice = User.builder().id(1L).email("alice@example.com").displayName("Alice").build();
        bob = User.builder().id(2L).email("bob@example.com").displayName("Bob").build();
        carol = User.builder().id(3L).email("carol@example.com").displayName("Carol").build();
        conversation = Conversation.builder().id(10L).build();
    }

    @Test
    void uploadAttachment_storesFileCreatesMessageAttachmentAndReceipts() {
        MockMultipartFile file = new MockMultipartFile("file", "photo.png", "image/png", new byte[]{1, 2});
        FileStorageService.StoredFile stored =
                new FileStorageService.StoredFile("photo.png", "uuid.png", "image/png", 2L);

        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
        when(conversationRepository.findById(10L)).thenReturn(Optional.of(conversation));
        when(conversationMemberRepository.existsByConversationIdAndUserId(10L, 1L)).thenReturn(true);
        when(fileStorageService.store(file)).thenReturn(stored);
        when(messageRepository.save(any(Message.class))).thenAnswer(inv -> {
            Message msg = inv.getArgument(0);
            msg.setId(50L);
            msg.setCreatedAt(LocalDateTime.now());
            msg.setUpdatedAt(LocalDateTime.now());
            return msg;
        });
        when(messageAttachmentRepository.save(any(MessageAttachment.class))).thenAnswer(inv -> {
            MessageAttachment att = inv.getArgument(0);
            att.setId(77L);
            return att;
        });
        when(conversationMemberRepository.findByConversationId(10L)).thenReturn(List.of(
                ConversationMember.builder().conversation(conversation).user(alice).build(),
                ConversationMember.builder().conversation(conversation).user(bob).build()
        ));

        MessageResponse response = attachmentService.uploadAttachment("alice@example.com", 10L, file, "  Look!  ");

        assertEquals(50L, response.getId());
        assertEquals("Look!", response.getContent());
        assertEquals(1, response.getAttachments().size());
        assertEquals(77L, response.getAttachments().get(0).getId());
        assertEquals("/api/attachments/77/download", response.getAttachments().get(0).getUrl());
        verify(messageReceiptRepository).saveAll(argThat(receipts -> {
            List<?> list = (List<?>) receipts;
            return list.size() == 1;
        }));
    }

    @Test
    void uploadAttachment_rejectsNonMemberWithoutStoringFile() {
        MockMultipartFile file = new MockMultipartFile("file", "photo.png", "image/png", new byte[]{1, 2});

        when(userRepository.findByEmail("carol@example.com")).thenReturn(Optional.of(carol));
        when(conversationRepository.findById(10L)).thenReturn(Optional.of(conversation));
        when(conversationMemberRepository.existsByConversationIdAndUserId(10L, 3L)).thenReturn(false);

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> attachmentService.uploadAttachment("carol@example.com", 10L, file, "")
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        verify(fileStorageService, never()).store(any());
    }

    @Test
    void loadAttachmentForDownload_returnsResourceForMember() {
        Message message = Message.builder().id(50L).conversation(conversation).build();
        MessageAttachment attachment = MessageAttachment.builder()
                .id(77L)
                .message(message)
                .originalFileName("doc.pdf")
                .storedFileName("uuid.pdf")
                .contentType("application/pdf")
                .fileSize(10L)
                .build();
        Resource resource = new ByteArrayResource(new byte[]{1, 2, 3});

        when(userRepository.findByEmail("bob@example.com")).thenReturn(Optional.of(bob));
        when(messageAttachmentRepository.findById(77L)).thenReturn(Optional.of(attachment));
        when(conversationMemberRepository.existsByConversationIdAndUserId(10L, 2L)).thenReturn(true);
        when(fileStorageService.loadAsResource("uuid.pdf")).thenReturn(resource);

        AttachmentService.AttachmentDownload result =
                attachmentService.loadAttachmentForDownload("bob@example.com", 77L);

        assertSame(resource, result.resource());
        assertEquals("doc.pdf", result.attachment().getOriginalFileName());
    }

    @Test
    void loadAttachmentForDownload_deniesNonMember() {
        Message message = Message.builder().id(50L).conversation(conversation).build();
        MessageAttachment attachment = MessageAttachment.builder()
                .id(77L)
                .message(message)
                .storedFileName("uuid.pdf")
                .build();

        when(userRepository.findByEmail("carol@example.com")).thenReturn(Optional.of(carol));
        when(messageAttachmentRepository.findById(77L)).thenReturn(Optional.of(attachment));
        when(conversationMemberRepository.existsByConversationIdAndUserId(10L, 3L)).thenReturn(false);

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> attachmentService.loadAttachmentForDownload("carol@example.com", 77L)
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        verify(fileStorageService, never()).loadAsResource(anyString());
    }

    @Test
    void loadAttachmentForDownload_throwsNotFoundWhenMissing() {
        when(userRepository.findByEmail("bob@example.com")).thenReturn(Optional.of(bob));
        when(messageAttachmentRepository.findById(999L)).thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> attachmentService.loadAttachmentForDownload("bob@example.com", 999L)
        );
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }
}
