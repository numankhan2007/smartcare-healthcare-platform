package com.smartcare.caretaker;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.context.ActiveProfiles;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:caretaker_test;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1;INIT=CREATE SCHEMA IF NOT EXISTS caretaker_service",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "jwt.secret=test-only-jwt-secret-key-with-at-least-32-bytes!"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CaretakerServiceIntegrationTests {

    private static final String SECRET = "test-only-jwt-secret-key-with-at-least-32-bytes!";

    @Autowired
    private MockMvc mockMvc;

    private String token(Long userId) {
        return "Bearer " + Jwts.builder()
                .subject(String.valueOf(userId))
                .claim("role", "PATIENT")
                .issuedAt(Date.from(Instant.now()))
                .expiration(Date.from(Instant.now().plusSeconds(3600)))
                .signWith(Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8)), Jwts.SIG.HS256)
                .compact();
    }

    @Test
    void caregiverEligibilityAndSosWorkflow_enforces15To75AgeAndConsent() throws Exception {
        // Underage (< 15) rejected
        mockMvc.perform(post("/api/v1/caretakers")
                        .header("Authorization", token(1L))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Minor Helper\",\"age\":13,\"relationship\":\"Sibling\",\"phoneNumber\":\"+91-9876543210\",\"consentAcknowledged\":true,\"primaryContact\":true}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.age").exists());

        // Missing safeguarding consent rejected
        mockMvc.perform(post("/api/v1/caretakers")
                        .header("Authorization", token(1L))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Meera Sundaram\",\"age\":42,\"relationship\":\"Spouse\",\"phoneNumber\":\"+91-9876543210\",\"consentAcknowledged\":false,\"primaryContact\":true}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.consentAcknowledged").exists());

        // Valid caregiver accepted
        mockMvc.perform(post("/api/v1/caretakers")
                        .header("Authorization", token(1L))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Meera Sundaram\",\"age\":42,\"relationship\":\"Spouse\",\"phoneNumber\":\"+91-9876543210\",\"email\":\"meera@example.com\",\"consentAcknowledged\":true,\"primaryContact\":true}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.fullName").value("Meera Sundaram"));

        // SOS trigger notifies caregiver and returns emergency disclaimer
        mockMvc.perform(post("/api/v1/sos/trigger")
                        .header("Authorization", token(1L))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"Feeling dizzy, need assistance\",\"locationLabel\":\"Home - Indiranagar\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.notifiedCount").value(1))
                .andExpect(jsonPath("$.alert.caregiverName").value("Meera Sundaram"))
                .andExpect(jsonPath("$.alert.status").value("ACTIVE"));

        mockMvc.perform(get("/api/v1/sos").header("Authorization", token(1L)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].status").value("ACTIVE"));
    }
}
