
package com.chatsphere.chatsphere_backend.message.repository;

import com.chatsphere.chatsphere_backend.message.entity.Message;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface MessageRepository extends JpaRepository<Message, Long> {

    Page<Message> findByConversationIdAndDeletedFalseOrderByCreatedAtDesc(
            Long conversationId,
            Pageable pageable
    );

    boolean existsByIdAndSenderId(Long messageId, Long senderId);
}
