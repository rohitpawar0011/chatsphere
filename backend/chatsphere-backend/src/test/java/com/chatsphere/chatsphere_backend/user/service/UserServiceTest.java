package com.chatsphere.chatsphere_backend.user.service;

import com.chatsphere.chatsphere_backend.common.exception.BadRequestException;
import com.chatsphere.chatsphere_backend.security.JwtService;
import com.chatsphere.chatsphere_backend.user.dto.LoginResponse;
import com.chatsphere.chatsphere_backend.user.dto.UpdateProfileRequest;
import com.chatsphere.chatsphere_backend.user.dto.UserSearchResponse;
import com.chatsphere.chatsphere_backend.user.entity.User;
import com.chatsphere.chatsphere_backend.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.List;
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

    @Test
    void searchUsers_returnsSafeDtosAndExcludesCurrentUser() {
        User bob = User.builder()
                .id(2L)
                .username("bob")
                .email("bob@secret.com")
                .password("hashed")
                .displayName("Bob Builder")
                .profilePicture("https://example.com/bob.png")
                .build();

        when(userRepository.searchUsers("bob", 1L, PageRequest.of(0, 20)))
                .thenReturn(new PageImpl<>(List.of(bob)));

        List<UserSearchResponse> results = userService.searchUsers("  bob  ", 1L);

        assertEquals(1, results.size());
        assertEquals(2L, results.get(0).getId());
        assertEquals("bob", results.get(0).getUsername());
        assertEquals("Bob Builder", results.get(0).getDisplayName());
        assertEquals("https://example.com/bob.png", results.get(0).getProfilePicture());
    }

    @Test
    void searchUsers_returnsEmptyForBlankQueryWithoutQueryingRepository() {
        assertTrue(userService.searchUsers("   ", 1L).isEmpty());
        assertTrue(userService.searchUsers(null, 1L).isEmpty());
        verify(userRepository, never()).searchUsers(anyString(), anyLong(), any());
    }
}
