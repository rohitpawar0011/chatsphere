
package com.chatsphere.chatsphere_backend.conversation.entity;

import com.chatsphere.chatsphere_backend.user.entity.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(
    name = "conversation_members",
    uniqueConstraints = {
        @UniqueConstraint(
            columnNames = {"conversation_id", "user_id"}
        )
    },
    indexes = {
        @Index(
            name = "idx_conv_members_user_conv",
            columnList = "user_id, conversation_id"
        )
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ConversationMember {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "conversation_id", nullable = false)
    private Conversation conversation;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, updatable = false)
    private LocalDateTime joinedAt;

    private LocalDateTime lastReadAt;

    @Column(nullable = false, length = 20)
    private String role;

    @PrePersist
    protected void onCreate() {
        joinedAt = LocalDateTime.now();

        if (role == null) {
            role = "MEMBER";
        }
    }
}
