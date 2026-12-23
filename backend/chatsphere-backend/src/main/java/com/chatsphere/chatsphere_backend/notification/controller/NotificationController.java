package com.chatsphere.chatsphere_backend.notification.controller;

import com.chatsphere.chatsphere_backend.notification.dto.NotificationResponse;
import com.chatsphere.chatsphere_backend.notification.service.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationService notificationService;

    @GetMapping
    public ResponseEntity<List<NotificationResponse>> getNotifications(
            Authentication authentication
    ) {
        return ResponseEntity.ok(
                notificationService.getUserNotifications(authentication.getName())
        );
    }

    @PutMapping("/{notificationId}/read")
    public ResponseEntity<NotificationResponse> markAsRead(
            @PathVariable Long notificationId,
            Authentication authentication
    ) {
        return ResponseEntity.ok(
                notificationService.markAsRead(
                        authentication.getName(),
                        notificationId
                )
        );
    }

    @PutMapping("/read-all")
    public ResponseEntity<Void> markAllAsRead(Authentication authentication) {
        notificationService.markAllAsRead(authentication.getName());
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{notificationId}")
    public ResponseEntity<Void> deleteNotification(
            @PathVariable Long notificationId,
            Authentication authentication
    ) {
        notificationService.deleteNotification(
                authentication.getName(),
                notificationId
        );
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping
    public ResponseEntity<Void> clearAll(Authentication authentication) {
        notificationService.clearAll(authentication.getName());
        return ResponseEntity.noContent().build();
    }
}
