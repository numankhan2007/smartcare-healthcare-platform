package com.smartcare.patient;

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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:patient_test;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1;INIT=CREATE SCHEMA IF NOT EXISTS patient_service",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "jwt.secret=test-only-jwt-secret-key-with-at-least-32-bytes!"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PatientServiceIntegrationTests {

    private static final String SECRET = "test-only-jwt-secret-key-with-at-least-32-bytes!";

    @Autowired
    private MockMvc mockMvc;

    private String token(Long userId, String role) {
        return "Bearer " + Jwts.builder()
                .subject(String.valueOf(userId))
                .claim("role", role)
                .issuedAt(Date.from(Instant.now()))
                .expiration(Date.from(Instant.now().plusSeconds(3600)))
                .signWith(Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8)), Jwts.SIG.HS256)
                .compact();
    }

    @Test
    void profileAndSymptomHistoryFlow_persistsAndEnforcesOwnership() throws Exception {
        mockMvc.perform(get("/api/v1/patients/me/profile"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(put("/api/v1/patients/me/profile")
                        .header("Authorization", token(10L, "PATIENT"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"age\":34,\"bloodGroup\":\"O+\",\"allergies\":\"Penicillin\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value(10))
                .andExpect(jsonPath("$.bloodGroup").value("O+"));

        mockMvc.perform(get("/api/v1/patients/10/profile")
                        .header("Authorization", token(20L, "PATIENT")))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/patients/10/profile")
                        .header("Authorization", token(99L, "DOCTOR")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.allergies").value("Penicillin"));

        mockMvc.perform(post("/api/v1/patients/me/assessments")
                        .header("Authorization", token(10L, "PATIENT"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"symptoms\":\"Migraine headache\",\"age\":34,\"duration\":\"3 days\",\"severity\":\"MODERATE\",\"recommendedSpecialist\":\"Neurologist\",\"urgency\":\"MODERATE\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.recommendedSpecialist").value("Neurologist"));

        mockMvc.perform(get("/api/v1/patients/me/assessments")
                        .header("Authorization", token(10L, "PATIENT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].recommendedSpecialist").value("Neurologist"));
    }
}
