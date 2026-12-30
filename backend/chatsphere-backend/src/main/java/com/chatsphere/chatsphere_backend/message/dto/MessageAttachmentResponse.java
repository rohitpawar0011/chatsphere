package com.chatsphere.chatsphere_backend.message.dto;

import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class MessageAttachmentResponse {

    private Long id;

    private String originalFileName;

    private String contentType;

    private long fileSize;

    private String url;

    private LocalDateTime createdAt;
}
