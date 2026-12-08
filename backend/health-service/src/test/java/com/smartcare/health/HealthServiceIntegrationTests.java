package com.smartcare.health;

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

import static org.hamcrest.Matchers.greaterThan;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:health_test;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1;INIT=CREATE SCHEMA IF NOT EXISTS health_service",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "jwt.secret=test-only-jwt-secret-key-with-at-least-32-bytes!"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class HealthServiceIntegrationTests {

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
    void mealLoggingAndNutritionSummary_autoEstimatesCaloriesAndAggregates() throws Exception {
        mockMvc.perform(get("/api/v1/diet/estimate").param("q", "2 idli sambar coffee"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.calories").value(276))
                .andExpect(jsonPath("$.matchedKnownFoods").value(true));

        mockMvc.perform(post("/api/v1/diet/meals")
                        .header("Authorization", token(5L))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mealType\":\"BREAKFAST\",\"foodItems\":\"2 idli with sambar and coffee\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.calories").value(276));

        mockMvc.perform(post("/api/v1/diet/meals")
                        .header("Authorization", token(5L))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mealType\":\"LUNCH\",\"foodItems\":\"rice dal salad\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.calories").value(495));

        mockMvc.perform(get("/api/v1/diet/summary").header("Authorization", token(5L)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalCalories").value(771))
                .andExpect(jsonPath("$.mealCount").value(2))
                .andExpect(jsonPath("$.byMealType.BREAKFAST").value(276))
                .andExpect(jsonPath("$.macros.proteinG", greaterThan(15.0)));
    }
}
