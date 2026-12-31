package com.chatsphere.chatsphere_backend.contact.service;

import com.chatsphere.chatsphere_backend.contact.dto.AddContactRequest;
import com.chatsphere.chatsphere_backend.contact.dto.ContactResponse;
import com.chatsphere.chatsphere_backend.contact.entity.Contact;
import com.chatsphere.chatsphere_backend.contact.repository.ContactRepository;
import com.chatsphere.chatsphere_backend.notification.service.NotificationService;
import com.chatsphere.chatsphere_backend.user.entity.User;
import com.chatsphere.chatsphere_backend.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ContactServiceTest {

    @Mock private ContactRepository contactRepository;
    @Mock private UserRepository userRepository;
    @Mock private NotificationService notificationService;

    @InjectMocks
    private ContactService contactService;

    private User alice;
    private User bob;
    private User carol;

    @BeforeEach
    void setUp() {
        alice = User.builder()
                .id(1L)
                .username("alice")
                .email("alice@example.com")
                .password("hashed")
                .displayName("Alice")
                .build();

        bob = User.builder()
                .id(2L)
                .username("bob")
                .email("bob@example.com")
                .password("hashed")
                .displayName("Bob Builder")
                .profilePicture("https://example.com/bob.png")
                .build();

        carol = User.builder()
                .id(3L)
                .username("carol")
                .email("carol@example.com")
                .password("hashed")
                .displayName("Carol Lee")
                .build();
    }

    @Test
    void getContacts_returnsSortedSafeDtos() {
        Contact c1 = Contact.builder()
                .id(10L)
                .owner(alice)
                .contactUser(carol)
                .nickname("Zed")
                .createdAt(LocalDateTime.of(2026, 1, 1, 10, 0))
                .build();

        Contact c2 = Contact.builder()
                .id(11L)
                .owner(alice)
                .contactUser(bob)
                .nickname(null)
                .createdAt(LocalDateTime.of(2026, 1, 1, 10, 5))
                .build();

        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
        when(contactRepository.findAllByOwnerId(1L)).thenReturn(List.of(c1, c2));

        List<ContactResponse> result = contactService.getContacts("alice@example.com");

        assertEquals(2, result.size());
        assertEquals(2L, result.get(0).getContactUserId());
        assertEquals("bob", result.get(0).getUsername());
        assertEquals("Bob Builder", result.get(0).getDisplayName());
        assertEquals("https://example.com/bob.png", result.get(0).getProfilePicture());
        assertNull(result.get(0).getNickname());
        assertEquals(3L, result.get(1).getContactUserId());
        assertEquals("Zed", result.get(1).getNickname());
    }

    @Test
    void addContact_savesTrimmedNicknameAndReturnsDto() {
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
        when(userRepository.findById(2L)).thenReturn(Optional.of(bob));
        when(contactRepository.existsByOwnerIdAndContactUserId(1L, 2L)).thenReturn(false);
        when(contactRepository.save(any(Contact.class))).thenAnswer(inv -> {
            Contact saved = inv.getArgument(0);
            saved.setId(20L);
            saved.setCreatedAt(LocalDateTime.of(2026, 1, 2, 12, 0));
            return saved;
        });

        ContactResponse response = contactService.addContact(
                "alice@example.com",
                new AddContactRequest(2L, "  Bestie  ")
        );

        ArgumentCaptor<Contact> captor = ArgumentCaptor.forClass(Contact.class);
        verify(contactRepository).save(captor.capture());
        assertEquals("Bestie", captor.getValue().getNickname());
        assertEquals(20L, response.getId());
        assertEquals(2L, response.getContactUserId());
        assertEquals("Bestie", response.getNickname());
        verify(notificationService).notifyContactAdded(bob, "Alice", 1L);
    }

    @Test
    void addContact_normalizesBlankNicknameToNull() {
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
        when(userRepository.findById(2L)).thenReturn(Optional.of(bob));
        when(contactRepository.existsByOwnerIdAndContactUserId(1L, 2L)).thenReturn(false);
        when(contactRepository.save(any(Contact.class))).thenAnswer(inv -> inv.getArgument(0));

        ContactResponse response = contactService.addContact(
                "alice@example.com",
                new AddContactRequest(2L, "   ")
        );

        assertNull(response.getNickname());
    }

    @Test
    void addContact_rejectsSelfAdd() {
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> contactService.addContact("alice@example.com", new AddContactRequest(1L, null))
        );
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        verify(contactRepository, never()).save(any());
    }

    @Test
    void addContact_rejectsDuplicateContact() {
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
        when(userRepository.findById(2L)).thenReturn(Optional.of(bob));
        when(contactRepository.existsByOwnerIdAndContactUserId(1L, 2L)).thenReturn(true);

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> contactService.addContact("alice@example.com", new AddContactRequest(2L, null))
        );
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        verify(contactRepository, never()).save(any());
    }

    @Test
    void addContact_throwsNotFoundWhenTargetUserMissing() {
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
        when(userRepository.findById(999L)).thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> contactService.addContact("alice@example.com", new AddContactRequest(999L, null))
        );
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    @Test
    void removeContact_deletesExistingContact() {
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
        when(contactRepository.existsByOwnerIdAndContactUserId(1L, 2L)).thenReturn(true);

        contactService.removeContact("alice@example.com", 2L);

        verify(contactRepository).deleteByOwnerIdAndContactUserId(1L, 2L);
    }

    @Test
    void removeContact_throwsNotFoundWhenMissing() {
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));
        when(contactRepository.existsByOwnerIdAndContactUserId(1L, 999L)).thenReturn(false);

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> contactService.removeContact("alice@example.com", 999L)
        );
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
        verify(contactRepository, never()).deleteByOwnerIdAndContactUserId(anyLong(), anyLong());
    }
}
