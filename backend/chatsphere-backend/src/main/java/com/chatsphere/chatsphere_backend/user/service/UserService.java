package com.chatsphere.chatsphere_backend.user.service;

import com.chatsphere.chatsphere_backend.user.dto.RegisterRequest;
import com.chatsphere.chatsphere_backend.user.dto.UserResponse;
import com.chatsphere.chatsphere_backend.user.entity.User;
import com.chatsphere.chatsphere_backend.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import com.chatsphere.chatsphere_backend.common.exception.BadRequestException;
import com.chatsphere.chatsphere_backend.security.JwtService;
import com.chatsphere.chatsphere_backend.user.dto.LoginRequest;
import com.chatsphere.chatsphere_backend.user.dto.LoginResponse;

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
                .username(request.getUsername())
                .email(request.getEmail())
                .password(passwordEncoder.encode(request.getPassword()))
                .displayName(request.getDisplayName())
                .build();

        User savedUser = userRepository.save(user);

        return UserResponse.builder()
                .id(savedUser.getId())
                .username(savedUser.getUsername())
                .email(savedUser.getEmail())
                .displayName(savedUser.getDisplayName())
                .profilePicture(savedUser.getProfilePicture())
                .build();
    }

    public LoginResponse login(LoginRequest request) {

    User user = userRepository.findByEmail(request.getEmail())
            .orElseThrow(() -> new BadRequestException("Invalid email or password"));

    if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
        throw new BadRequestException("Invalid email or password");
    }

    String token = jwtService.generateToken(user.getEmail());

    UserResponse userResponse = UserResponse.builder()
            .id(user.getId())
            .username(user.getUsername())
            .email(user.getEmail())
            .displayName(user.getDisplayName())
            .profilePicture(user.getProfilePicture())
            .build();

    return LoginResponse.builder()
            .token(token)
            .user(userResponse)
            .build();
}
}