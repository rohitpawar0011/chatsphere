package com.chatsphere.chatsphere_backend.common.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.InputStream;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@Slf4j
public class LocalFileStorageService implements FileStorageService {

    public static final long MAX_FILE_SIZE_BYTES = 10L * 1024 * 1024; // 10 MB

    private static final Map<String, Set<String>> ALLOWED_MIME_EXTENSIONS = Map.ofEntries(
            Map.entry("image/jpeg", Set.of(".jpg", ".jpeg")),
            Map.entry("image/png", Set.of(".png")),
            Map.entry("image/gif", Set.of(".gif")),
            Map.entry("image/webp", Set.of(".webp")),
            Map.entry("application/pdf", Set.of(".pdf")),
            Map.entry("text/plain", Set.of(".txt")),
            Map.entry("application/msword", Set.of(".doc")),
            Map.entry("application/vnd.openxmlformats-officedocument.wordprocessingml.document", Set.of(".docx")),
            Map.entry("application/vnd.ms-excel", Set.of(".xls")),
            Map.entry("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", Set.of(".xlsx")),
            Map.entry("application/zip", Set.of(".zip")),
            Map.entry("application/x-zip-compressed", Set.of(".zip"))
    );

    private static final Map<String, String> DEFAULT_EXTENSION_BY_MIME = Map.ofEntries(
            Map.entry("image/jpeg", ".jpg"),
            Map.entry("image/png", ".png"),
            Map.entry("image/gif", ".gif"),
            Map.entry("image/webp", ".webp"),
            Map.entry("application/pdf", ".pdf"),
            Map.entry("text/plain", ".txt"),
            Map.entry("application/msword", ".doc"),
            Map.entry("application/vnd.openxmlformats-officedocument.wordprocessingml.document", ".docx"),
            Map.entry("application/vnd.ms-excel", ".xls"),
            Map.entry("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ".xlsx"),
            Map.entry("application/zip", ".zip"),
            Map.entry("application/x-zip-compressed", ".zip")
    );

    private final Path uploadRoot;

    public LocalFileStorageService(
            @Value("${app.upload.attachments-dir:uploads/attachments}") String attachmentsDir
    ) {
        this.uploadRoot = Paths.get(attachmentsDir).toAbsolutePath().normalize();
    }

    @Override
    public StoredFile store(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Attachment file is required"
            );
        }

        if (file.getSize() > MAX_FILE_SIZE_BYTES) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "File size must not exceed 10 MB"
            );
        }

        String contentType = file.getContentType() == null
                ? ""
                : file.getContentType().toLowerCase(Locale.ROOT).trim();

        Set<String> allowedExtensions = ALLOWED_MIME_EXTENSIONS.get(contentType);
        if (allowedExtensions == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Unsupported file type. Allowed: images (JPEG, PNG, GIF, WebP) and documents (PDF, TXT, DOC, DOCX, XLS, XLSX, ZIP)"
            );
        }

        String safeOriginalName = sanitizeFileName(file.getOriginalFilename());
        String extension = extractExtension(safeOriginalName);

        if (!extension.isEmpty() && !allowedExtensions.contains(extension)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "File extension does not match its content type"
            );
        }

        if (extension.isEmpty()) {
            extension = DEFAULT_EXTENSION_BY_MIME.getOrDefault(contentType, "");
        }

        String storedFileName = UUID.randomUUID() + extension;
        Path targetPath = resolveSafePath(storedFileName);

        try {
            Files.createDirectories(uploadRoot);
            try (InputStream inputStream = file.getInputStream()) {
                Files.copy(inputStream, targetPath, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException ex) {
            log.error("Failed to store attachment file", ex);
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Failed to store attachment file"
            );
        }

        return new StoredFile(
                safeOriginalName,
                storedFileName,
                contentType,
                file.getSize()
        );
    }

    @Override
    public Resource loadAsResource(String storedFileName) {
        Path filePath = resolveSafePath(storedFileName);

        try {
            Resource resource = new UrlResource(filePath.toUri());
            if (!resource.exists() || !resource.isReadable()) {
                throw new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Attachment file not found"
                );
            }
            return resource;
        } catch (MalformedURLException ex) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid attachment path"
            );
        }
    }

    @Override
    public void deleteIfExists(String storedFileName) {
        if (storedFileName == null || storedFileName.isBlank()) {
            return;
        }

        try {
            Path filePath = resolveSafePath(storedFileName);
            Files.deleteIfExists(filePath);
        } catch (IOException | ResponseStatusException ex) {
            log.warn("Could not delete attachment file: {}", storedFileName, ex);
        }
    }

    private Path resolveSafePath(String storedFileName) {
        if (storedFileName == null || storedFileName.isBlank()
                || storedFileName.contains("/")
                || storedFileName.contains("\\")
                || storedFileName.contains("..")) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid file path"
            );
        }

        Path resolved = uploadRoot.resolve(storedFileName).normalize();
        if (!resolved.startsWith(uploadRoot)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid file path"
            );
        }
        return resolved;
    }

    private String sanitizeFileName(String rawName) {
        if (rawName == null || rawName.isBlank()) {
            return "attachment";
        }
        // Strip any directory components from Windows or POSIX paths
        String baseName = rawName.replace('\\', '/');
        int lastSlash = baseName.lastIndexOf('/');
        if (lastSlash >= 0) {
            baseName = baseName.substring(lastSlash + 1);
        }
        baseName = baseName.replaceAll("[\\r\\n\\t\"]", "_").trim();
        if (baseName.isEmpty()) {
            return "attachment";
        }
        return baseName.length() > 255 ? baseName.substring(baseName.length() - 255) : baseName;
    }

    private String extractExtension(String fileName) {
        int dot = fileName.lastIndexOf('.');
        if (dot <= 0 || dot == fileName.length() - 1) {
            return "";
        }
        return fileName.substring(dot).toLowerCase(Locale.ROOT);
    }
}
