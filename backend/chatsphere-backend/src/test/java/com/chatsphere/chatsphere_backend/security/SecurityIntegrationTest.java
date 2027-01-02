package com.chatsphere.chatsphere_backend.security;

import com.chatsphere.chatsphere_backend.contact.repository.ContactRepository;
import com.chatsphere.chatsphere_backend.conversation.entity.Conversation;
import com.chatsphere.chatsphere_backend.conversation.entity.ConversationType;
import com.chatsphere.chatsphere_backend.conversation.repository.ConversationMemberRepository;
import com.chatsphere.chatsphere_backend.conversation.repository.ConversationRepository;
import com.chatsphere.chatsphere_backend.message.entity.Message;
import com.chatsphere.chatsphere_backend.message.entity.MessageAttachment;
import com.chatsphere.chatsphere_backend.message.repository.MessageAttachmentRepository;
import com.chatsphere.chatsphere_backend.message.repository.MessageReceiptRepository;
import com.chatsphere.chatsphere_backend.message.repository.MessageRepository;
import com.chatsphere.chatsphere_backend.notification.repository.NotificationRepository;
import com.chatsphere.chatsphere_backend.user.entity.User;
import com.chatsphere.chatsphere_backend.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SecurityIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private JwtService jwtService;
    @Autowired private PasswordEncoder passwordEncoder;

    @MockitoBean private UserRepository userRepository;
    @MockitoBean private ConversationRepository conversationRepository;
    @MockitoBean private ConversationMemberRepository conversationMemberRepository;
    @MockitoBean private MessageRepository messageRepository;
    @MockitoBean private MessageAttachmentRepository messageAttachmentRepository;
    @MockitoBean private MessageReceiptRepository messageReceiptRepository;
    @MockitoBean private ContactRepository contactRepository;
    @MockitoBean private NotificationRepository notificationRepository;
    @MockitoBean private TransactionTemplate transactionTemplate;

    private User alice;
    private String aliceToken;

    @BeforeEach
    void setUp() {
        alice = User.builder()
                .id(1L)
                .username("alice")
                .email("alice@example.com")
                .password(passwordEncoder.encode("password123"))
                .displayName("Alice")
                .enabled(true)
                .build();

        aliceToken = jwtService.generateToken(alice.getEmail());
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
    }

    @Test
    void register_andLogin_succeedWithValidPayloads() throws Exception {
        when(userRepository.existsByUsername("newuser")).thenReturn(false);
        when(userRepository.existsByEmail("new@example.com")).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(5L);
            return u;
        });

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "newuser",
                                  "email": "new@example.com",
                                  "password": "password123",
                                  "displayName": "New User"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value("new@example.com"));

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "alice@example.com",
                                  "password": "password123"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.user.email").value("alice@example.com"));
    }

    @Test
    void login_withInvalidCredentials_returnsBadRequest() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "alice@example.com",
                                  "password": "wrongpassword"
                                }
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void protectedEndpoints_return401WithoutOrWithInvalidJwt() throws Exception {
        mockMvc.perform(get("/api/conversations"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/profile/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer invalid.jwt.token"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/contacts"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void nonMember_receives403OnMessagesGroupsAndAttachments() throws Exception {
        Conversation group = Conversation.builder()
                .id(10L)
                .name("Secret Group")
                .type(ConversationType.GROUP)
                .createdBy(User.builder().id(2L).build())
                .build();

        when(conversationRepository.existsById(10L)).thenReturn(true);
        when(conversationRepository.findById(10L)).thenReturn(Optional.of(group));
        when(conversationMemberRepository.existsByConversationIdAndUserId(10L, 1L)).thenReturn(false);
        when(conversationMemberRepository.findByConversationIdAndUserId(10L, 1L)).thenReturn(Optional.empty());

        Message msg = Message.builder().id(50L).conversation(group).build();
        MessageAttachment att = MessageAttachment.builder()
                .id(77L)
                .message(msg)
                .storedFileName("secret.pdf")
                .build();
        when(messageAttachmentRepository.findById(77L)).thenReturn(Optional.of(att));

        mockMvc.perform(get("/api/messages/conversation/10")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + aliceToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/groups/10")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + aliceToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/attachments/77/download")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + aliceToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void openApiDocs_isPubliclyAccessible() throws Exception {
        mockMvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.info.title").value("ChatSphere API"));
    }
}
