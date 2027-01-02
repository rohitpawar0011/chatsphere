package com.chatsphere.chatsphere_backend;

import com.chatsphere.chatsphere_backend.contact.repository.ContactRepository;
import com.chatsphere.chatsphere_backend.conversation.repository.ConversationMemberRepository;
import com.chatsphere.chatsphere_backend.conversation.repository.ConversationRepository;
import com.chatsphere.chatsphere_backend.message.repository.MessageAttachmentRepository;
import com.chatsphere.chatsphere_backend.message.repository.MessageReceiptRepository;
import com.chatsphere.chatsphere_backend.message.repository.MessageRepository;
import com.chatsphere.chatsphere_backend.notification.repository.NotificationRepository;
import com.chatsphere.chatsphere_backend.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest
@ActiveProfiles("test")
class ChatsphereBackendApplicationTests {

    @MockitoBean private UserRepository userRepository;
    @MockitoBean private ConversationRepository conversationRepository;
    @MockitoBean private ConversationMemberRepository conversationMemberRepository;
    @MockitoBean private MessageRepository messageRepository;
    @MockitoBean private MessageAttachmentRepository messageAttachmentRepository;
    @MockitoBean private MessageReceiptRepository messageReceiptRepository;
    @MockitoBean private ContactRepository contactRepository;
    @MockitoBean private NotificationRepository notificationRepository;
    @MockitoBean private TransactionTemplate transactionTemplate;

    @Test
    void contextLoads() {
    }
}
