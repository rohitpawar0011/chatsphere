package com.chatsphere.chatsphere_backend.user.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
@AllArgsConstructor
public class UserSearchResponse {

    private Long id;
    private String username;
    private String displayName;
    private String profilePicture;
}
