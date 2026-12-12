package com.smartcare.user.controller;

import com.smartcare.user.config.SecurityConfig;
import com.smartcare.user.config.RequestCorrelationFilter;
import com.smartcare.user.dto.UserRegistrationRequest;
import com.smartcare.user.dto.UserRequest;
import com.smartcare.user.dto.UserResponse;
import com.smartcare.user.entity.Role;
import com.smartcare.user.entity.User;
import com.smartcare.user.exception.DuplicateEmailException;
import com.smartcare.user.exception.GlobalExceptionHandler;
import com.smartcare.user.exception.UserNotFoundException;
import com.smartcare.user.security.JwtAuthenticationFilter;
import com.smartcare.user.security.JwtService;
import com.smartcare.user.security.RestAccessDeniedHandler;
import com.smartcare.user.security.RestAuthenticationEntryPoint;
import com.smartcare.user.security.UserSecurity;
import com.smartcare.user.service.UserService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest({UserController.class, AdminUserController.class})
@Import({
        GlobalExceptionHandler.class,
        RequestCorrelationFilter.class,
        SecurityConfig.class,
        JwtAuthenticationFilter.class,
        RestAuthenticationEntryPoint.class,
        RestAccessDeniedHandler.class,
        JwtService.class,
        UserSecurity.class
})
@TestPropertySource(properties = "jwt.secret=test-only-jwt-secret-key-with-at-least-32-bytes!")
@ActiveProfiles("test")
class UserControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private UserService userService;

    private String bearerTokenFor(Long userId, Role role) {
        User user = new User("Test User", "user" + userId + "@example.com", null, "hash");
        user.setId(userId);
        user.setRole(role);
        return "Bearer " + jwtService.generateToken(user);
    }

    @Test
    void createUser_validRequest_returns201WithoutCredentials() throws Exception {
        Instant now = Instant.parse("2026-01-01T10:00:00Z");
        UserResponse response = new UserResponse(1L, "Aarav Sharma", "aarav@example.com", "+91-9876543210", Role.PATIENT, now, now);
        when(userService.createUser(any(UserRegistrationRequest.class))).thenReturn(response);

        String body = """
                {
                  "fullName": "Aarav Sharma",
                  "email": "aarav@example.com",
                  "phoneNumber": "+91-9876543210",
                  "password": "StrongPassword123!"
                }
                """;

        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", bearerTokenFor(1L, Role.ADMIN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.fullName").value("Aarav Sharma"))
                .andExpect(jsonPath("$.email").value("aarav@example.com"))
                .andExpect(jsonPath("$.role").value("PATIENT"))
                .andExpect(jsonPath("$.password").doesNotExist())
                .andExpect(jsonPath("$.passwordHash").doesNotExist());
    }

    @Test
    void createUser_missingPassword_returns400() throws Exception {
        String body = """
                {
                  "fullName": "Aarav Sharma",
                  "email": "aarav@example.com"
                }
                """;

        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", bearerTokenFor(1L, Role.ADMIN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors.password").exists());
    }

    @Test
    void createUser_emptyPassword_returns400() throws Exception {
        String body = """
                {
                  "fullName": "Aarav Sharma",
                  "email": "aarav@example.com",
                  "password": ""
                }
                """;

        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", bearerTokenFor(1L, Role.ADMIN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors.password").exists());
    }

    @Test
    void createUser_shortPassword_returns400() throws Exception {
        String body = """
                {
                  "fullName": "Aarav Sharma",
                  "email": "aarav@example.com",
                  "password": "short"
                }
                """;

        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", bearerTokenFor(1L, Role.ADMIN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors.password").exists());
    }

    @Test
    void createUser_passwordExceeding72Bytes_returns400() throws Exception {
        String longPassword = "A".repeat(73);
        String body = """
                {
                  "fullName": "Aarav Sharma",
                  "email": "aarav@example.com",
                  "password": "%s"
                }
                """.formatted(longPassword);

        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", bearerTokenFor(1L, Role.ADMIN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors.password").exists());
    }

    @Test
    void createUser_emptyFullNameAndInvalidEmail_returns400() throws Exception {
        String body = """
                {
                  "fullName": "",
                  "email": "invalid-email",
                  "password": "StrongPassword123!"
                }
                """;

        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", bearerTokenFor(1L, Role.ADMIN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("Bad Request"))
                .andExpect(jsonPath("$.path").value("/api/v1/users"))
                .andExpect(jsonPath("$.fieldErrors.fullName").exists())
                .andExpect(jsonPath("$.fieldErrors.email").exists())
                .andExpect(jsonPath("$.type").value("about:blank"))
                .andExpect(jsonPath("$.title").value("Bad Request"))
                .andExpect(jsonPath("$.detail").value("Validation failed for one or more fields."))
                .andExpect(jsonPath("$.instance").value("/api/v1/users"))
                .andExpect(jsonPath("$.requestId").isNotEmpty())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.header()
                        .exists("X-Request-ID"));
    }

    @Test
    void createUser_emailExceedingMaxLength_returns400() throws Exception {
        String longEmail = "a".repeat(245) + "@example.com";
        String body = """
                {
                  "fullName": "Aarav Sharma",
                  "email": "%s",
                  "password": "StrongPassword123!"
                }
                """.formatted(longEmail);

        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", bearerTokenFor(1L, Role.ADMIN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors.email").exists());
    }

    @Test
    void createUser_malformedJson_returns400() throws Exception {
        String malformedBody = """
                {
                  "fullName": "Aarav Sharma",
                  "email":
                """;

        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", bearerTokenFor(1L, Role.ADMIN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(malformedBody))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Malformed JSON request body."));
    }

    @Test
    void createUser_numericFullName_returns400() throws Exception {
        String body = """
                {
                  "fullName": 12345,
                  "email": "aarav@example.com",
                  "password": "StrongPassword123!"
                }
                """;

        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", bearerTokenFor(1L, Role.ADMIN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("Bad Request"))
                .andExpect(jsonPath("$.message").value("Invalid field type in JSON request body."))
                .andExpect(jsonPath("$.path").value("/api/v1/users"));
    }

    @Test
    void createUser_booleanEmail_returns400() throws Exception {
        String body = """
                {
                  "fullName": "Aarav Sharma",
                  "email": true,
                  "password": "StrongPassword123!"
                }
                """;

        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", bearerTokenFor(1L, Role.ADMIN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Invalid field type in JSON request body."));
    }

    @Test
    void createUser_arrayFullName_returns400() throws Exception {
        String body = """
                {
                  "fullName": ["Aarav", "Sharma"],
                  "email": "aarav@example.com",
                  "password": "StrongPassword123!"
                }
                """;

        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", bearerTokenFor(1L, Role.ADMIN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Invalid field type in JSON request body."));
    }

    @Test
    void createUser_objectPhoneNumber_returns400() throws Exception {
        String body = """
                {
                  "fullName": "Aarav Sharma",
                  "email": "aarav@example.com",
                  "phoneNumber": {"number": "9876543210"},
                  "password": "StrongPassword123!"
                }
                """;

        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", bearerTokenFor(1L, Role.ADMIN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Invalid field type in JSON request body."));
    }

    @Test
    void createUser_duplicateEmail_returns409() throws Exception {
        when(userService.createUser(any(UserRegistrationRequest.class)))
                .thenThrow(new DuplicateEmailException("aarav@example.com"));

        String body = """
                {
                  "fullName": "Aarav Sharma",
                  "email": "aarav@example.com",
                  "password": "StrongPassword123!"
                }
                """;

        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", bearerTokenFor(1L, Role.ADMIN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.error").value("Conflict"));
    }

    @Test
    void createUser_databaseUniqueConstraintViolation_returns409WithoutSqlLeak() throws Exception {
        when(userService.createUser(any(UserRegistrationRequest.class)))
                .thenThrow(new DataIntegrityViolationException("ERROR: duplicate key value violates unique constraint \"uk_users_email\""));

        String body = """
                {
                  "fullName": "Aarav Sharma",
                  "email": "aarav@example.com",
                  "password": "StrongPassword123!"
                }
                """;

        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", bearerTokenFor(1L, Role.ADMIN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.message").value("A user with this email already exists."));
    }

    @Test
    void createUser_unauthenticatedOrPatient_isRejected() throws Exception {
        String body = """
                {
                  "fullName": "Bypass Attempt",
                  "email": "bypass@example.com",
                  "password": "StrongPassword123!"
                }
                """;

        mockMvc.perform(post("/api/v1/users")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", bearerTokenFor(2L, Role.PATIENT))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isForbidden());
    }

    @Test
    void getAllUsers_unauthenticated_returns401() throws Exception {
        mockMvc.perform(get("/api/v1/users"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Unauthorized"))
                .andExpect(jsonPath("$.requestId").isNotEmpty())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.header()
                        .exists("X-Request-ID"));
    }

    @Test
    void getAllUsers_asPatient_returns403() throws Exception {
        mockMvc.perform(get("/api/v1/users")
                        .header("Authorization", bearerTokenFor(1L, Role.PATIENT)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.error").value("Forbidden"))
                .andExpect(jsonPath("$.requestId").isNotEmpty())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.header()
                        .exists("X-Request-ID"));
    }

    @Test
    void getCurrentUser_authenticated_returnsProfile() throws Exception {
        Instant now = Instant.parse("2026-01-01T10:00:00Z");
        UserResponse response = new UserResponse(1L, "Arun Kumar", "arun@example.com", null, Role.PATIENT, now, now);
        when(userService.getUserById(1L)).thenReturn(response);

        mockMvc.perform(get("/api/v1/users/me")
                        .header("Authorization", bearerTokenFor(1L, Role.PATIENT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.email").value("arun@example.com"));
    }

    @Test
    void updateUserRole_asAdmin_returns200() throws Exception {
        Instant now = Instant.parse("2026-01-01T10:00:00Z");
        UserResponse response = new UserResponse(2L, "Dr. Kavya", "kavya@example.com", null, Role.DOCTOR, now, now);
        when(userService.updateUserRole(2L, Role.DOCTOR)).thenReturn(response);

        mockMvc.perform(put("/api/v1/users/2/role")
                        .header("Authorization", bearerTokenFor(999L, Role.ADMIN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"DOCTOR\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("DOCTOR"));
    }

    @Test
    void getAllUsers_asAdmin_returns200WithoutCredentials() throws Exception {
        Instant now = Instant.parse("2026-01-01T10:00:00Z");
        UserResponse user = new UserResponse(1L, "Aarav Sharma", "aarav@example.com", null, Role.PATIENT, now, now);
        when(userService.getUsers(any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(user), PageRequest.of(0, 20), 1));

        mockMvc.perform(get("/api/v1/users")
                        .header("Authorization", bearerTokenFor(999L, Role.ADMIN)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].id").value(1))
                .andExpect(jsonPath("$.content[0].email").value("aarav@example.com"))
                .andExpect(jsonPath("$.content[0].password").doesNotExist())
                .andExpect(jsonPath("$.content[0].passwordHash").doesNotExist())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.header()
                        .string("Deprecation", "true"))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.header()
                        .string("Link", "</api/v1/admin/users>; rel=\"successor-version\""));
    }

    @Test
    void paginatedAdminUsers_asAdmin_returnsPageMetadataAndSafeUserDtos() throws Exception {
        Instant now = Instant.parse("2026-01-01T10:00:00Z");
        UserResponse user = new UserResponse(2L, "Patient Two", "patient2@example.com", null, Role.PATIENT, now, now);
        when(userService.getUsers(any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(user), PageRequest.of(1, 5), 6));

        mockMvc.perform(get("/api/v1/admin/users")
                        .param("page", "1")
                        .param("size", "5")
                        .header("Authorization", bearerTokenFor(999L, Role.ADMIN)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].id").value(2))
                .andExpect(jsonPath("$.content[0].passwordHash").doesNotExist())
                .andExpect(jsonPath("$.page").value(1))
                .andExpect(jsonPath("$.size").value(5))
                .andExpect(jsonPath("$.totalElements").value(6))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.first").value(false))
                .andExpect(jsonPath("$.last").value(true))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.header()
                        .exists("X-Request-ID"));
    }

    @Test
    void paginatedAdminUsers_patientRole_returns403() throws Exception {
        mockMvc.perform(get("/api/v1/admin/users")
                        .header("Authorization", bearerTokenFor(1L, Role.PATIENT)))
                .andExpect(status().isForbidden());
    }

    @Test
    void paginatedAdminUsers_rejectsUnboundedPageSize() throws Exception {
        mockMvc.perform(get("/api/v1/admin/users")
                        .param("size", "101")
                        .header("Authorization", bearerTokenFor(999L, Role.ADMIN)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.type").value("about:blank"))
                .andExpect(jsonPath("$.detail").value(
                        "Page must be non-negative and size must be between 1 and 100."));
    }

    @Test
    void legacyAdminUserList_rejectsUnboundedPageSize() throws Exception {
        mockMvc.perform(get("/api/v1/users")
                        .param("size", "1000")
                        .header("Authorization", bearerTokenFor(999L, Role.ADMIN)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void getUserById_unauthenticated_returns401() throws Exception {
        mockMvc.perform(get("/api/v1/users/1"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));
    }

    @Test
    void getUserById_invalidBearerToken_returns401() throws Exception {
        mockMvc.perform(get("/api/v1/users/1")
                        .header("Authorization", "Bearer invalid.jwt.token"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));
    }

    @Test
    void getUserById_otherPatient_returns403() throws Exception {
        mockMvc.perform(get("/api/v1/users/2")
                        .header("Authorization", bearerTokenFor(1L, Role.PATIENT)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));
    }

    @Test
    void getUserById_ownerPatient_returns200WithoutCredentials() throws Exception {
        Instant now = Instant.parse("2026-01-01T10:00:00Z");
        UserResponse response = new UserResponse(1L, "Aarav Sharma", "aarav@example.com", null, Role.PATIENT, now, now);
        when(userService.getUserById(1L)).thenReturn(response);

        mockMvc.perform(get("/api/v1/users/1")
                        .header("Authorization", bearerTokenFor(1L, Role.PATIENT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.fullName").value("Aarav Sharma"))
                .andExpect(jsonPath("$.password").doesNotExist())
                .andExpect(jsonPath("$.passwordHash").doesNotExist());
    }

    @Test
    void getUserById_notFoundAsAdmin_returns404() throws Exception {
        when(userService.getUserById(99L)).thenThrow(new UserNotFoundException(99L));

        mockMvc.perform(get("/api/v1/users/99")
                        .header("Authorization", bearerTokenFor(999L, Role.ADMIN)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.error").value("Not Found"));
    }

    @Test
    void updateUser_validRequestAsOwner_returns200() throws Exception {
        Instant now = Instant.parse("2026-01-01T10:00:00Z");
        UserResponse response = new UserResponse(1L, "Updated Name", "updated@example.com", "9876543210", Role.PATIENT, now, now);
        when(userService.updateUser(eq(1L), any(UserRequest.class))).thenReturn(response);

        String body = """
                {
                  "fullName": "Updated Name",
                  "email": "updated@example.com",
                  "phoneNumber": "9876543210"
                }
                """;

        mockMvc.perform(put("/api/v1/users/1")
                        .header("Authorization", bearerTokenFor(1L, Role.PATIENT))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("Updated Name"))
                .andExpect(jsonPath("$.email").value("updated@example.com"))
                .andExpect(jsonPath("$.password").doesNotExist())
                .andExpect(jsonPath("$.passwordHash").doesNotExist());
    }

    @Test
    void updateUser_otherPatient_returns403() throws Exception {
        String body = """
                {
                  "fullName": "Updated Name",
                  "email": "updated@example.com"
                }
                """;

        mockMvc.perform(put("/api/v1/users/2")
                        .header("Authorization", bearerTokenFor(1L, Role.PATIENT))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));
    }

    @Test
    void updateUser_numericFullName_returns400() throws Exception {
        String body = """
                {
                  "fullName": 999,
                  "email": "aarav@example.com"
                }
                """;

        mockMvc.perform(put("/api/v1/users/1")
                        .header("Authorization", bearerTokenFor(1L, Role.PATIENT))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Invalid field type in JSON request body."));
    }

    @Test
    void updateUser_booleanEmail_returns400() throws Exception {
        String body = """
                {
                  "fullName": "Aarav Sharma",
                  "email": false
                }
                """;

        mockMvc.perform(put("/api/v1/users/1")
                        .header("Authorization", bearerTokenFor(1L, Role.PATIENT))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Invalid field type in JSON request body."));
    }

    @Test
    void updateUser_arrayFullName_returns400() throws Exception {
        String body = """
                {
                  "fullName": ["Aarav", "Sharma"],
                  "email": "aarav@example.com"
                }
                """;

        mockMvc.perform(put("/api/v1/users/1")
                        .header("Authorization", bearerTokenFor(1L, Role.PATIENT))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Invalid field type in JSON request body."));
    }

    @Test
    void updateUser_objectPhoneNumber_returns400() throws Exception {
        String body = """
                {
                  "fullName": "Aarav Sharma",
                  "email": "aarav@example.com",
                  "phoneNumber": {"number": "9876543210"}
                }
                """;

        mockMvc.perform(put("/api/v1/users/1")
                        .header("Authorization", bearerTokenFor(1L, Role.PATIENT))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Invalid field type in JSON request body."));
    }

    @Test
    void updateUser_notFoundAsAdmin_returns404() throws Exception {
        when(userService.updateUser(eq(99L), any(UserRequest.class)))
                .thenThrow(new UserNotFoundException(99L));

        String body = """
                {
                  "fullName": "Updated Name",
                  "email": "updated@example.com"
                }
                """;

        mockMvc.perform(put("/api/v1/users/99")
                        .header("Authorization", bearerTokenFor(999L, Role.ADMIN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    void deleteUser_asPatient_returns403() throws Exception {
        mockMvc.perform(delete("/api/v1/users/1")
                        .header("Authorization", bearerTokenFor(1L, Role.PATIENT)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));
    }

    @Test
    void deleteUser_asAdmin_returns204() throws Exception {
        doNothing().when(userService).deleteUser(1L);

        mockMvc.perform(delete("/api/v1/users/1")
                        .header("Authorization", bearerTokenFor(999L, Role.ADMIN)))
                .andExpect(status().isNoContent());
    }

    @Test
    void deleteUser_notFoundAsAdmin_returns404() throws Exception {
        doThrow(new UserNotFoundException(99L)).when(userService).deleteUser(99L);

        mockMvc.perform(delete("/api/v1/users/99")
                        .header("Authorization", bearerTokenFor(999L, Role.ADMIN)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    void unexpectedError_returns500WithGenericMessage() throws Exception {
        when(userService.getUsers(any(Pageable.class))).thenThrow(new RuntimeException("Internal DB password leak"));

        mockMvc.perform(get("/api/v1/users")
                        .header("Authorization", bearerTokenFor(999L, Role.ADMIN)))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.status").value(500))
                .andExpect(jsonPath("$.message").value("An unexpected error occurred. Please try again later."));
    }
}
