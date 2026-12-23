package com.chatsphere.chatsphere_backend.notification.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
@AllArgsConstructor
public class NotificationResponse {

    private Long id;

    private String title;

    private String message;

    private Long conversationId;

    private Long messageId;

    private boolean read;

    private LocalDateTime createdAt;
}
