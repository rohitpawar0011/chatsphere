package com.chatsphere.chatsphere_backend.profile.service;

import com.chatsphere.chatsphere_backend.profile.dto.ProfileResponse;
import com.chatsphere.chatsphere_backend.user.dto.UpdateProfileRequest;
import com.chatsphere.chatsphere_backend.user.entity.User;
import com.chatsphere.chatsphere_backend.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ProfileServiceTest {

    @Mock
    private UserRepository userRepository;

    @TempDir
    Path tempDir;

    private ProfileService profileService;
    private User alice;

    @BeforeEach
    void setUp() {
        profileService = new ProfileService(userRepository, tempDir.toString());

        alice = User.builder()
                .id(1L)
                .username("alice")
                .email("alice@example.com")
                .password("secret-hash")
                .displayName("Alice")
                .profilePicture(null)
                .createdAt(LocalDateTime.of(2026, 1, 1, 10, 0))
                .updatedAt(LocalDateTime.of(2026, 1, 1, 10, 0))
                .build();
    }

    @Test
    void getMyProfile_returnsProfileResponse() {
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));

        ProfileResponse response = profileService.getMyProfile("alice@example.com");

        assertEquals(1L, response.getId());
        assertEquals("alice", response.getUsername());
        assertEquals("Alice", response.getDisplayName());
        assertEquals("alice@example.com", response.getEmail());
        assertNull(response.getProfilePicture());
    }

    @Test
    void getMyProfile_throwsNotFoundWhenUserMissing() {
        when(userRepository.findByEmail("missing@example.com")).thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> profileService.getMyProfile("missing@example.com")
        );
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    @Test
    void updateProfile_updatesDisplayNameAndUsername() {
        UpdateProfileRequest request = new UpdateProfileRequest();
        request.setDisplayName("  Alice Smith  ");
        request.setUsername("  alice_smith  ");

        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
        when(userRepository.existsByUsername("alice_smith")).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        ProfileResponse response = profileService.updateProfile("alice@example.com", request);

        assertEquals("Alice Smith", response.getDisplayName());
        assertEquals("alice_smith", response.getUsername());
        verify(userRepository).save(alice);
    }

    @Test
    void updateProfile_rejectsDuplicateUsername() {
        UpdateProfileRequest request = new UpdateProfileRequest();
        request.setUsername("taken_user");

        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
        when(userRepository.existsByUsername("taken_user")).thenReturn(true);

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> profileService.updateProfile("alice@example.com", request)
        );
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        verify(userRepository, never()).save(any());
    }

    @Test
    void updateProfile_allowsKeepingOwnUsername() {
        UpdateProfileRequest request = new UpdateProfileRequest();
        request.setUsername("alice");
        request.setDisplayName("Alice Updated");

        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        ProfileResponse response = profileService.updateProfile("alice@example.com", request);

        assertEquals("alice", response.getUsername());
        assertEquals("Alice Updated", response.getDisplayName());
        verify(userRepository, never()).existsByUsername(anyString());
    }

    @Test
    void uploadAvatar_storesFileAndDeletesPreviousLocalAvatar() throws IOException {
        Path oldFile = tempDir.resolve("old-avatar.png");
        Files.writeString(oldFile, "old");
        alice.setProfilePicture(ProfileService.AVATAR_URL_PREFIX + "old-avatar.png");

        MockMultipartFile file = new MockMultipartFile(
                "file",
                "../../evil.png",
                "image/png",
                new byte[]{1, 2, 3, 4}
        );

        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        ProfileResponse response = profileService.uploadAvatar("alice@example.com", file);

        assertNotNull(response.getProfilePicture());
        assertTrue(response.getProfilePicture().startsWith(ProfileService.AVATAR_URL_PREFIX));
        assertTrue(response.getProfilePicture().endsWith(".png"));
        assertFalse(response.getProfilePicture().contains("evil"));

        String newFilename = response.getProfilePicture().substring(ProfileService.AVATAR_URL_PREFIX.length());
        assertTrue(Files.exists(tempDir.resolve(newFilename)));
        assertFalse(Files.exists(oldFile));
    }

    @Test
    void uploadAvatar_rejectsUnsupportedMimeType() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "doc.pdf",
                "application/pdf",
                new byte[]{1, 2, 3}
        );

        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> profileService.uploadAvatar("alice@example.com", file)
        );
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        verify(userRepository, never()).save(any());
    }

    @Test
    void uploadAvatar_rejectsOversizedFile() {
        byte[] tooBig = new byte[(int) ProfileService.MAX_AVATAR_SIZE_BYTES + 1];
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "large.jpg",
                "image/jpeg",
                tooBig
        );

        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> profileService.uploadAvatar("alice@example.com", file)
        );
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        verify(userRepository, never()).save(any());
    }

    @Test
    void uploadAvatar_rejectsEmptyFile() {
        MockMultipartFile empty = new MockMultipartFile(
                "file",
                "empty.png",
                "image/png",
                new byte[0]
        );

        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> profileService.uploadAvatar("alice@example.com", empty)
        );
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }
}
