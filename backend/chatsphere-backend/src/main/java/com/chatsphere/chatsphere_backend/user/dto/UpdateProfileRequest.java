package com.chatsphere.chatsphere_backend.user.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class UpdateProfileRequest {

    @Size(min = 3, max = 50)
    private String username;

    @Email
    @Size(max = 100)
    private String email;

    @Size(min = 2, max = 100)
    private String displayName;

    @Size(max = 500)
    private String profilePicture;
}