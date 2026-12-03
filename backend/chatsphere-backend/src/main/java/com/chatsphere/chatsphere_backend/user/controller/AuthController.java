package com.chatsphere.chatsphere_backend.user.controller;

import com.chatsphere.chatsphere_backend.user.dto.RegisterRequest;
import com.chatsphere.chatsphere_backend.user.dto.UserResponse;
import com.chatsphere.chatsphere_backend.user.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import com.chatsphere.chatsphere_backend.user.dto.LoginRequest;
import com.chatsphere.chatsphere_backend.user.dto.LoginResponse;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final UserService userService;

    @PostMapping("/register")
    public ResponseEntity<UserResponse> register(
            @Valid @RequestBody RegisterRequest request) {

        UserResponse response = userService.register(request);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(response);
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(
        @Valid @RequestBody LoginRequest request) {
            
        LoginResponse response = userService.login(request);
        return ResponseEntity.ok(response);
    }
}