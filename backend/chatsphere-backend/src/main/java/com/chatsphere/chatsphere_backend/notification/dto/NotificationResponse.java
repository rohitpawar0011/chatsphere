package com.chatsphere.chatsphere_backend.notification.dto;

import com.chatsphere.chatsphere_backend.notification.entity.NotificationType;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
@AllArgsConstructor
public class NotificationResponse {

    private Long id;

    private NotificationType type;

    private String title;

    private String message;

    private Long referenceId;

    private Long conversationId;

    private Long messageId;

    private boolean read;

    private LocalDateTime createdAt;

    @JsonProperty("isRead")
    public boolean isReadFlag() {
        return read;
    }
}
