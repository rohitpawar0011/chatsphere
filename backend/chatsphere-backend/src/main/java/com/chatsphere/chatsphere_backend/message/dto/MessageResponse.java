
package com.chatsphere.chatsphere_backend.message.dto;

import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;
import java.util.List;

@Getter
@Builder
public class MessageResponse {

    private Long id;

    private String content;

    private Long senderId;

    private String senderName;

    private String senderProfilePicture;

    private Long conversationId;

    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;

    private boolean edited;

    private boolean deleted;

    private String status;

    private List<MessageAttachmentResponse> attachments;
}
