package com.chatsphere.chatsphere_backend.user.service;

import com.chatsphere.chatsphere_backend.common.exception.BadRequestException;
import com.chatsphere.chatsphere_backend.security.JwtService;
import com.chatsphere.chatsphere_backend.user.dto.LoginRequest;
import com.chatsphere.chatsphere_backend.user.dto.LoginResponse;
import com.chatsphere.chatsphere_backend.user.dto.RegisterRequest;
import com.chatsphere.chatsphere_backend.user.dto.UpdateProfileRequest;
import com.chatsphere.chatsphere_backend.user.dto.UserResponse;
import com.chatsphere.chatsphere_backend.user.dto.UserSearchResponse;
import com.chatsphere.chatsphere_backend.user.entity.User;
import com.chatsphere.chatsphere_backend.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public UserResponse register(RegisterRequest request) {

        if (userRepository.existsByUsername(request.getUsername())) {
            throw new BadRequestException("Username already exists");
        }

        if (userRepository.existsByEmail(request.getEmail())) {
            throw new BadRequestException("Email already exists");
        }

        User user = User.builder()
                .username(request.getUsername().trim())
                .email(request.getEmail().trim())
                .password(passwordEncoder.encode(request.getPassword()))
                .displayName(request.getDisplayName().trim())
                .build();

        User savedUser = userRepository.save(user);

        return toUserResponse(savedUser);
    }

    public LoginResponse login(LoginRequest request) {

        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> new BadRequestException("Invalid email or password"));

        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new BadRequestException("Invalid email or password");
        }

        String token = jwtService.generateToken(user.getEmail());

        return LoginResponse.builder()
                .token(token)
                .user(toUserResponse(user))
                .build();
    }

    @Transactional(readOnly = true)
    public UserResponse getCurrentUser(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new BadRequestException("User not found"));

        return toUserResponse(user);
    }

    @Transactional
    public LoginResponse updateProfile(String currentEmail, UpdateProfileRequest request) {
        User user = userRepository.findByEmail(currentEmail)
                .orElseThrow(() -> new BadRequestException("User not found"));

        if (request.getUsername() != null) {
            String trimmedUsername = request.getUsername().trim();
            if (trimmedUsername.isEmpty()) {
                throw new BadRequestException("Username cannot be empty");
            }
            if (!trimmedUsername.equals(user.getUsername()) &&
                    userRepository.existsByUsername(trimmedUsername)) {
                throw new BadRequestException("Username already exists");
            }
            user.setUsername(trimmedUsername);
        }

        if (request.getEmail() != null) {
            String trimmedEmail = request.getEmail().trim();
            if (trimmedEmail.isEmpty()) {
                throw new BadRequestException("Email cannot be empty");
            }
            if (!trimmedEmail.equalsIgnoreCase(user.getEmail()) &&
                    userRepository.existsByEmail(trimmedEmail)) {
                throw new BadRequestException("Email already exists");
            }
            user.setEmail(trimmedEmail);
        }

        if (request.getDisplayName() != null) {
            String trimmedDisplayName = request.getDisplayName().trim();
            if (trimmedDisplayName.isEmpty()) {
                throw new BadRequestException("Display name cannot be empty");
            }
            user.setDisplayName(trimmedDisplayName);
        }

        if (request.getProfilePicture() != null) {
            String trimmedPicture = request.getProfilePicture().trim();
            user.setProfilePicture(trimmedPicture.isEmpty() ? null : trimmedPicture);
        }

        User savedUser = userRepository.save(user);

        // Issue a fresh JWT so sessions remain valid if email (JWT subject) changed.
        String token = jwtService.generateToken(savedUser.getEmail());

        return LoginResponse.builder()
                .token(token)
                .user(toUserResponse(savedUser))
                .build();
    }

    @Transactional(readOnly = true)
    public List<UserSearchResponse> searchUsers(String query, Long currentUserId) {
        if (query == null || query.isBlank()) {
            return List.of();
        }

        String trimmed = query.trim();
        return userRepository
                .searchUsers(trimmed, currentUserId, PageRequest.of(0, 20))
                .stream()
                .map(user -> UserSearchResponse.builder()
                        .id(user.getId())
                        .username(user.getUsername())
                        .displayName(user.getDisplayName())
                        .profilePicture(user.getProfilePicture())
                        .build())
                .toList();
    }

    private UserResponse toUserResponse(User user) {
        return UserResponse.builder()
                .id(user.getId())
                .username(user.getUsername())
                .email(user.getEmail())
                .displayName(user.getDisplayName())
                .profilePicture(user.getProfilePicture())
                .build();
    }
}