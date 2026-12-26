package com.chatsphere.chatsphere_backend.contact.controller;

import com.chatsphere.chatsphere_backend.contact.dto.AddContactRequest;
import com.chatsphere.chatsphere_backend.contact.dto.ContactResponse;
import com.chatsphere.chatsphere_backend.contact.service.ContactService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/contacts")
@RequiredArgsConstructor
public class ContactController {

    private final ContactService contactService;

    // List saved contacts for the authenticated user
    @GetMapping
    public ResponseEntity<List<ContactResponse>> getContacts(
            Authentication authentication
    ) {
        List<ContactResponse> contacts = contactService.getContacts(
                authentication.getName()
        );
        return ResponseEntity.ok(contacts);
    }

    // Add a user to the authenticated user's contacts
    @PostMapping
    public ResponseEntity<ContactResponse> addContact(
            @Valid @RequestBody AddContactRequest request,
            Authentication authentication
    ) {
        ContactResponse response = contactService.addContact(
                authentication.getName(),
                request
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // Remove a user from the authenticated user's contacts
    @DeleteMapping("/{contactUserId}")
    public ResponseEntity<Void> removeContact(
            @PathVariable Long contactUserId,
            Authentication authentication
    ) {
        contactService.removeContact(
                authentication.getName(),
                contactUserId
        );
        return ResponseEntity.noContent().build();
    }
}
