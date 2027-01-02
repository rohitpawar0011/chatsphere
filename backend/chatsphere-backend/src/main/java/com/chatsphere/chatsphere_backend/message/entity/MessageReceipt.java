
package com.chatsphere.chatsphere_backend.message.entity;

import com.chatsphere.chatsphere_backend.user.entity.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(
    name = "message_receipts",
    uniqueConstraints = {
        @UniqueConstraint(
            columnNames = {"message_id", "recipient_id"}
        )
    },
    indexes = {
        @Index(
            name = "idx_message_receipts_message_recipient",
            columnList = "message_id, recipient_id"
        )
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MessageReceipt {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "message_id", nullable = false)
    private Message message;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "recipient_id", nullable = false)
    private User recipient;

    private LocalDateTime deliveredAt;

    private LocalDateTime readAt;
}
