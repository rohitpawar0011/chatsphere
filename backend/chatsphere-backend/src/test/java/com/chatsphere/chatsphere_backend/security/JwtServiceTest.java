package com.chatsphere.chatsphere_backend.security;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class JwtServiceTest {

    private static final String TEST_SECRET =
            "test-secret-key-for-jwt-service-unit-tests-at-least-32-bytes";
    private static final String OTHER_SECRET =
            "different-secret-key-for-signature-tampering-tests-32-bytes";

    @Test
    void generateAndValidateToken_succeedsForValidToken() {
        JwtService jwtService = new JwtService(TEST_SECRET, 60_000L);

        String token = jwtService.generateToken("alice@example.com");

        assertNotNull(token);
        assertFalse(token.isBlank());
        assertTrue(jwtService.isTokenValid(token));
        assertEquals("alice@example.com", jwtService.extractEmail(token));
    }

    @Test
    void isTokenValid_returnsFalseForExpiredToken() {
        JwtService expiredService = new JwtService(TEST_SECRET, -1_000L);
        String expiredToken = expiredService.generateToken("alice@example.com");

        assertFalse(expiredService.isTokenValid(expiredToken));
    }

    @Test
    void isTokenValid_returnsFalseForMalformedOrTamperedToken() {
        JwtService jwtService = new JwtService(TEST_SECRET, 60_000L);
        JwtService otherService = new JwtService(OTHER_SECRET, 60_000L);

        String validToken = jwtService.generateToken("alice@example.com");
        String tamperedToken = validToken.substring(0, validToken.length() - 2) + "xx";
        String wrongKeyToken = otherService.generateToken("alice@example.com");

        assertFalse(jwtService.isTokenValid("not.a.valid.jwt"));
        assertFalse(jwtService.isTokenValid(""));
        assertFalse(jwtService.isTokenValid(tamperedToken));
        assertFalse(jwtService.isTokenValid(wrongKeyToken));
    }
}
