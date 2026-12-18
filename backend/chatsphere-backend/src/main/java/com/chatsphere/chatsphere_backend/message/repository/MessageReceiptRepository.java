package com.chatsphere.chatsphere_backend.message.repository;

import com.chatsphere.chatsphere_backend.message.entity.MessageReceipt;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MessageReceiptRepository
        extends JpaRepository<MessageReceipt, Long> {

    List<MessageReceipt> findByMessageId(Long messageId);

    Optional<MessageReceipt> findByMessageIdAndRecipientId(
            Long messageId,
            Long recipientId
    );
}