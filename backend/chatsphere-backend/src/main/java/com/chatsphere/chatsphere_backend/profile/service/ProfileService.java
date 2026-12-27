package com.chatsphere.chatsphere_backend.profile.service;

import com.chatsphere.chatsphere_backend.profile.dto.ProfileResponse;
import com.chatsphere.chatsphere_backend.user.dto.UpdateProfileRequest;
import com.chatsphere.chatsphere_backend.user.entity.User;
import com.chatsphere.chatsphere_backend.user.repository.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
@Transactional
@Slf4j
public class ProfileService {

    public static final long MAX_AVATAR_SIZE_BYTES = 5L * 1024 * 1024; // 5 MB
    public static final String AVATAR_URL_PREFIX = "/uploads/avatars/";

    private static final Map<String, String> ALLOWED_CONTENT_TYPES = Map.of(
            "image/jpeg", ".jpg",
            "image/png", ".png",
            "image/webp", ".webp",
            "image/gif", ".gif"
    );

    private final UserRepository userRepository;
    private final Path uploadRoot;

    public ProfileService(
            UserRepository userRepository,
            @Value("${app.upload.avatars-dir:uploads/avatars}") String avatarsDir
    ) {
        this.userRepository = userRepository;
        this.uploadRoot = Paths.get(avatarsDir).toAbsolutePath().normalize();
    }

    // Fetch current authenticated user's profile
    @Transactional(readOnly = true)
    public ProfileResponse getMyProfile(String currentUserEmail) {
        User user = getUserByEmail(currentUserEmail);
        return toResponse(user);
    }

    // Update displayName and username (validates username uniqueness if changed)
    public ProfileResponse updateProfile(
            String currentUserEmail,
            UpdateProfileRequest request
    ) {
        User user = getUserByEmail(currentUserEmail);

        if (request == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Profile update request is required"
            );
        }

        if (request.getUsername() != null) {
            String trimmedUsername = request.getUsername().trim();
            if (trimmedUsername.length() < 3 || trimmedUsername.length() > 50) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Username must be between 3 and 50 characters"
                );
            }

            if (!trimmedUsername.equals(user.getUsername())) {
                if (userRepository.existsByUsername(trimmedUsername)) {
                    throw new ResponseStatusException(
                            HttpStatus.CONFLICT,
                            "Username is already taken"
                    );
                }
                user.setUsername(trimmedUsername);
            }
        }

        if (request.getDisplayName() != null) {
            String trimmedDisplayName = request.getDisplayName().trim();
            if (trimmedDisplayName.length() < 2 || trimmedDisplayName.length() > 100) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Display name must be between 2 and 100 characters"
                );
            }
            user.setDisplayName(trimmedDisplayName);
        }

        User saved = userRepository.save(user);
        return toResponse(saved);
    }

    // Validate, store avatar safely on disk, and update User.profilePicture
    public ProfileResponse uploadAvatar(
            String currentUserEmail,
            MultipartFile file
    ) {
        User user = getUserByEmail(currentUserEmail);

        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Avatar file is required"
            );
        }

        if (file.getSize() > MAX_AVATAR_SIZE_BYTES) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Avatar file size must not exceed 5 MB"
            );
        }

        String contentType = file.getContentType() == null
                ? ""
                : file.getContentType().toLowerCase(Locale.ROOT);
        String extension = ALLOWED_CONTENT_TYPES.get(contentType);
        if (extension == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Only JPEG, PNG, WebP, and GIF images are allowed"
            );
        }

        String filename = UUID.randomUUID() + extension;
        Path targetPath = uploadRoot.resolve(filename).normalize();

        if (!targetPath.startsWith(uploadRoot)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid upload path"
            );
        }

        try {
            Files.createDirectories(uploadRoot);
            try (InputStream inputStream = file.getInputStream()) {
                Files.copy(inputStream, targetPath, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException ex) {
            log.error("Failed to store uploaded avatar", ex);
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Failed to store avatar image"
            );
        }

        String previousAvatar = user.getProfilePicture();
        user.setProfilePicture(AVATAR_URL_PREFIX + filename);
        User saved = userRepository.save(user);

        deleteOldLocalAvatar(previousAvatar, targetPath);

        return toResponse(saved);
    }

    private void deleteOldLocalAvatar(String previousAvatar, Path currentTarget) {
        if (previousAvatar == null || !previousAvatar.startsWith(AVATAR_URL_PREFIX)) {
            return;
        }

        String oldFilename = previousAvatar.substring(AVATAR_URL_PREFIX.length());
        if (oldFilename.isBlank() || oldFilename.contains("/") || oldFilename.contains("\\") || oldFilename.contains("..")) {
            return;
        }

        Path oldPath = uploadRoot.resolve(oldFilename).normalize();
        if (!oldPath.startsWith(uploadRoot) || oldPath.equals(currentTarget)) {
            return;
        }

        try {
            Files.deleteIfExists(oldPath);
        } catch (IOException ex) {
            log.warn("Could not delete previous avatar file: {}", oldFilename, ex);
        }
    }

    private User getUserByEmail(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));
    }

    private ProfileResponse toResponse(User user) {
        return ProfileResponse.builder()
                .id(user.getId())
                .username(user.getUsername())
                .displayName(user.getDisplayName())
                .email(user.getEmail())
                .profilePicture(user.getProfilePicture())
                .createdAt(user.getCreatedAt())
                .updatedAt(user.getUpdatedAt())
                .build();
    }
}
