package com.chatsphere.chatsphere_backend.user.controller;

import com.chatsphere.chatsphere_backend.user.dto.LoginResponse;
import com.chatsphere.chatsphere_backend.user.dto.UpdateProfileRequest;
import com.chatsphere.chatsphere_backend.user.dto.UserResponse;
import com.chatsphere.chatsphere_backend.user.dto.UserSearchResponse;
import com.chatsphere.chatsphere_backend.user.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    @GetMapping("/me")
    public ResponseEntity<UserResponse> getCurrentUser(
            Authentication authentication) {

        return ResponseEntity.ok(
                userService.getCurrentUser(authentication.getName())
        );
    }

    @PutMapping("/me")
    public ResponseEntity<LoginResponse> updateCurrentUser(
            @Valid @RequestBody UpdateProfileRequest request,
            Authentication authentication) {

        return ResponseEntity.ok(
                userService.updateProfile(authentication.getName(), request)
        );
    }

    @GetMapping("/search")
    public ResponseEntity<List<UserSearchResponse>> searchUsers(
            @RequestParam(name = "q", defaultValue = "") String query,
            Authentication authentication) {

        Long currentUserId = userService
                .getCurrentUser(authentication.getName())
                .getId();

        return ResponseEntity.ok(
                userService.searchUsers(query, currentUserId)
        );
    }
}