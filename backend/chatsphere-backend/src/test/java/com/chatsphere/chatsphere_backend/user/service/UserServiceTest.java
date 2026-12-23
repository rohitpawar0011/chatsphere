package com.chatsphere.chatsphere_backend.user.service;

import com.chatsphere.chatsphere_backend.common.exception.BadRequestException;
import com.chatsphere.chatsphere_backend.security.JwtService;
import com.chatsphere.chatsphere_backend.user.dto.LoginResponse;
import com.chatsphere.chatsphere_backend.user.dto.UpdateProfileRequest;
import com.chatsphere.chatsphere_backend.user.entity.User;
import com.chatsphere.chatsphere_backend.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock private UserRepository userRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private JwtService jwtService;

    @InjectMocks
    private UserService userService;

    @Test
    void updateProfile_updatesFieldsAndReturnsFreshJwt() {
        User existing = User.builder()
                .id(1L)
                .username("alice")
                .email("old@example.com")
                .displayName("Alice")
                .profilePicture(null)
                .build();

        UpdateProfileRequest request = new UpdateProfileRequest();
        request.setUsername("alice_new");
        request.setEmail("new@example.com");
        request.setDisplayName("Alice Smith");
        request.setProfilePicture("https://example.com/pic.png");

        when(userRepository.findByEmail("old@example.com")).thenReturn(Optional.of(existing));
        when(userRepository.existsByUsername("alice_new")).thenReturn(false);
        when(userRepository.existsByEmail("new@example.com")).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(jwtService.generateToken("new@example.com")).thenReturn("fresh-jwt");

        LoginResponse response = userService.updateProfile("old@example.com", request);

        assertEquals("fresh-jwt", response.getToken());
        assertEquals("alice_new", response.getUser().getUsername());
        assertEquals("new@example.com", response.getUser().getEmail());
        assertEquals("Alice Smith", response.getUser().getDisplayName());
        assertEquals("https://example.com/pic.png", response.getUser().getProfilePicture());
    }

    @Test
    void updateProfile_rejectsDuplicateUsername() {
        User existing = User.builder()
                .id(1L)
                .username("alice")
                .email("alice@example.com")
                .displayName("Alice")
                .build();

        UpdateProfileRequest request = new UpdateProfileRequest();
        request.setUsername("taken");

        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(existing));
        when(userRepository.existsByUsername("taken")).thenReturn(true);

        assertThrows(
                BadRequestException.class,
                () -> userService.updateProfile("alice@example.com", request)
        );
        verify(userRepository, never()).save(any());
    }
}
