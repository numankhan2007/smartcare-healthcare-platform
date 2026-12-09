package com.smartcare.user;

import com.smartcare.user.entity.Role;
import com.smartcare.user.entity.User;
import com.smartcare.user.repository.UserRepository;
import com.smartcare.user.security.JwtService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(properties = {
        "spring.jpa.hibernate.ddl-auto=validate",
        "jwt.secret=test-only-jwt-secret-key-with-at-least-32-bytes!"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class UserServiceApplicationTests {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private MockMvc mockMvc;

    @Test
    void contextLoadsWithAnIsolatedEmptyTestDatabase() {
        assertTrue(userRepository.findAll().isEmpty());
    }

    @Test
    void generatedOpenApiIncludesBoundedAdminUserRoute() throws Exception {
        User admin = new User("OpenAPI Admin", "admin@example.test", null, "unused");
        admin.setId(900L);
        admin.setRole(Role.ADMIN);
        String token = jwtService.generateToken(admin);

        mockMvc.perform(get("/v3/api-docs")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.info.title").value("SmartCare User Service API"))
                .andExpect(jsonPath("$.paths['/api/v1/admin/users'].get").exists())
                .andExpect(jsonPath("$.paths['/api/v1/admin/users'].get.security[0].bearerAuth").exists());
    }
}
