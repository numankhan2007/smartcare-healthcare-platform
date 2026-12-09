package com.smartcare.hospital;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.context.ActiveProfiles;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "spring.jpa.hibernate.ddl-auto=validate",
        "smartcare.seed.enabled=true",
        "jwt.secret=test-only-jwt-secret-key-with-at-least-32-bytes!"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class HospitalServiceIntegrationTests {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void searchHospitalsAndDoctors_filtersByRadiusSpecialtyAndRating() throws Exception {
        mockMvc.perform(get("/api/v1/hospitals")
                        .param("lat", "12.9716")
                        .param("lng", "77.5946")
                        .param("radiusKm", "20")
                        .param("specialty", "Neurologist"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(1))))
                .andExpect(jsonPath("$[0].name").value("ClearView Multispecialty Hospital"));

        mockMvc.perform(get("/api/v1/doctors")
                        .param("specialty", "Dermatologist")
                        .param("minRating", "4.5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].specialization").value("Dermatologist"));

        mockMvc.perform(get("/api/v1/doctors/specializations"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(8))));
    }
}
