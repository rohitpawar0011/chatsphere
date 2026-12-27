package com.chatsphere.chatsphere_backend.profile.dto;

import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class ProfileResponse {

    private Long id;

    private String username;

    private String displayName;

    private String email;

    private String profilePicture;

    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;
}
