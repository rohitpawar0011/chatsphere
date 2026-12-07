
package com.chatsphere.chatsphere_backend.conversation.repository;

import com.chatsphere.chatsphere_backend.conversation.entity.ConversationMember;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ConversationMemberRepository
        extends JpaRepository<ConversationMember, Long> {

    // Find all conversations belonging to a user
    List<ConversationMember> findByUserId(Long userId);

    // Find all members of a conversation
    List<ConversationMember> findByConversationId(Long conversationId);

    // Check whether a user belongs to a conversation
    boolean existsByConversationIdAndUserId(
            Long conversationId,
            Long userId
    );
}
