package com.chatsphere.chatsphere_backend.common.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;

class LocalFileStorageServiceTest {

    @TempDir
    Path tempDir;

    private LocalFileStorageService storageService;

    @BeforeEach
    void setUp() {
        storageService = new LocalFileStorageService(tempDir.toString());
    }

    @Test
    void store_savesValidImageWithUuidNameAndSanitizesPath() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "../../folder/my photo.png",
                "image/png",
                new byte[]{1, 2, 3, 4}
        );

        FileStorageService.StoredFile stored = storageService.store(file);

        assertEquals("my photo.png", stored.originalFileName());
        assertEquals("image/png", stored.contentType());
        assertEquals(4L, stored.fileSize());
        assertTrue(stored.storedFileName().endsWith(".png"));
        assertFalse(stored.storedFileName().contains("my photo"));
        assertTrue(Files.exists(tempDir.resolve(stored.storedFileName())));
    }

    @Test
    void store_savesValidPdfDocument() {
        MockMultipartFile pdf = new MockMultipartFile(
                "file",
                "report.pdf",
                "application/pdf",
                new byte[]{5, 6, 7}
        );

        FileStorageService.StoredFile stored = storageService.store(pdf);

        assertEquals("report.pdf", stored.originalFileName());
        assertTrue(stored.storedFileName().endsWith(".pdf"));
        assertTrue(Files.exists(tempDir.resolve(stored.storedFileName())));
    }

    @Test
    void store_rejectsUnsupportedMimeType() {
        MockMultipartFile exe = new MockMultipartFile(
                "file",
                "malware.exe",
                "application/x-msdownload",
                new byte[]{1, 2}
        );

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> storageService.store(exe)
        );
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void store_rejectsMismatchedExtension() {
        MockMultipartFile spoofed = new MockMultipartFile(
                "file",
                "script.html",
                "image/png",
                new byte[]{1, 2}
        );

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> storageService.store(spoofed)
        );
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void store_rejectsOversizedFile() {
        byte[] tooLarge = new byte[(int) LocalFileStorageService.MAX_FILE_SIZE_BYTES + 1];
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "huge.png",
                "image/png",
                tooLarge
        );

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> storageService.store(file)
        );
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void loadAsResource_loadsStoredFileAndRejectsPathTraversal() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "notes.txt",
                "text/plain",
                "hello".getBytes()
        );
        FileStorageService.StoredFile stored = storageService.store(file);

        Resource resource = storageService.loadAsResource(stored.storedFileName());
        assertTrue(resource.exists());

        ResponseStatusException traversal = assertThrows(
                ResponseStatusException.class,
                () -> storageService.loadAsResource("../secret.txt")
        );
        assertEquals(HttpStatus.BAD_REQUEST, traversal.getStatusCode());

        storageService.deleteIfExists(stored.storedFileName());
        assertFalse(Files.exists(tempDir.resolve(stored.storedFileName())));
    }
}
