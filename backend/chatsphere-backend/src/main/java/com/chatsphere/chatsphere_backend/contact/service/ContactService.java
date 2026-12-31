package com.chatsphere.chatsphere_backend.contact.service;

import com.chatsphere.chatsphere_backend.contact.dto.AddContactRequest;
import com.chatsphere.chatsphere_backend.contact.dto.ContactResponse;
import com.chatsphere.chatsphere_backend.contact.entity.Contact;
import com.chatsphere.chatsphere_backend.contact.repository.ContactRepository;
import com.chatsphere.chatsphere_backend.notification.service.NotificationService;
import com.chatsphere.chatsphere_backend.user.entity.User;
import com.chatsphere.chatsphere_backend.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Comparator;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
@Transactional
public class ContactService {

    private final ContactRepository contactRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;

    // List all saved contacts for the authenticated user
    @Transactional(readOnly = true)
    public List<ContactResponse> getContacts(String currentUserEmail) {
        User owner = getUserByEmail(currentUserEmail);

        return contactRepository.findAllByOwnerId(owner.getId())
                .stream()
                .sorted(Comparator
                        .comparing(this::sortKey)
                        .thenComparing(contact -> safeLower(contact.getContactUser().getUsername())))
                .map(this::toResponse)
                .toList();
    }

    // Add a user to the authenticated user's contact list
    public ContactResponse addContact(
            String currentUserEmail,
            AddContactRequest request
    ) {
        User owner = getUserByEmail(currentUserEmail);

        if (request == null || request.getContactUserId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Contact user ID is required"
            );
        }

        if (owner.getId().equals(request.getContactUserId())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "You cannot add yourself as a contact"
            );
        }

        User targetUser = userRepository.findById(request.getContactUserId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        if (contactRepository.existsByOwnerIdAndContactUserId(owner.getId(), targetUser.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "User is already in your contacts"
            );
        }

        String nickname = normalizeNickname(request.getNickname());

        Contact contact = Contact.builder()
                .owner(owner)
                .contactUser(targetUser)
                .nickname(nickname)
                .build();

        Contact saved = contactRepository.save(contact);
        notificationService.notifyContactAdded(
                targetUser,
                owner.getDisplayName(),
                owner.getId()
        );
        return toResponse(saved);
    }

    // Remove a user from the authenticated user's contact list
    public void removeContact(String currentUserEmail, Long contactUserId) {
        User owner = getUserByEmail(currentUserEmail);

        if (!contactRepository.existsByOwnerIdAndContactUserId(owner.getId(), contactUserId)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Contact not found"
            );
        }

        contactRepository.deleteByOwnerIdAndContactUserId(owner.getId(), contactUserId);
    }

    private String normalizeNickname(String nickname) {
        if (nickname == null) {
            return null;
        }
        String trimmed = nickname.trim();
        if (trimmed.isEmpty()) {
            return null;
        }
        if (trimmed.length() > 100) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Nickname cannot exceed 100 characters"
            );
        }
        return trimmed;
    }

    private User getUserByEmail(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));
    }

    private ContactResponse toResponse(Contact contact) {
        User user = contact.getContactUser();
        return ContactResponse.builder()
                .id(contact.getId())
                .contactUserId(user.getId())
                .username(user.getUsername())
                .displayName(user.getDisplayName())
                .profilePicture(user.getProfilePicture())
                .nickname(contact.getNickname())
                .createdAt(contact.getCreatedAt())
                .build();
    }

    private String sortKey(Contact contact) {
        String label = contact.getNickname() != null && !contact.getNickname().isBlank()
                ? contact.getNickname()
                : contact.getContactUser().getDisplayName();
        return safeLower(label);
    }

    private String safeLower(String value) {
        return value == null ? "" : value.toLowerCase(Locale.ROOT);
    }
}
