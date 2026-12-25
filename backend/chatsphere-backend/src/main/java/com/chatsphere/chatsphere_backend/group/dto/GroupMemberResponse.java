package com.chatsphere.chatsphere_backend.group.dto;

import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class GroupMemberResponse {

    private Long userId;

    private String username;

    private String displayName;

    private String profilePicture;

    private String role;

    private LocalDateTime joinedAt;
}
