package com.chatsphere.chatsphere_backend.contact.dto;

import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class ContactResponse {

    private Long id;

    private Long contactUserId;

    private String username;

    private String displayName;

    private String profilePicture;

    private String nickname;

    private LocalDateTime createdAt;
}
