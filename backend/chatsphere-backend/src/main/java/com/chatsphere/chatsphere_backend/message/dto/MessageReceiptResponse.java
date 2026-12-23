package com.chatsphere.chatsphere_backend.message.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
@AllArgsConstructor
public class MessageReceiptResponse {

    private Long messageId;

    private Long conversationId;

    private Long recipientId;

    private String status;

    private LocalDateTime deliveredAt;

    private LocalDateTime readAt;
}
