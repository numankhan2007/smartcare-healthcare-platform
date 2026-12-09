package com.smartcare.user.controller;

import com.smartcare.user.dto.ChangePasswordRequest;
import com.smartcare.user.dto.LoginRequest;
import com.smartcare.user.dto.LoginResponse;
import com.smartcare.user.dto.SupabaseExchangeRequest;
import com.smartcare.user.dto.UserRegistrationRequest;
import com.smartcare.user.service.AuthService;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * REST controller exposing authentication endpoints for the SmartCare User Service.
 */
@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }

    @PostMapping("/register")
    public ResponseEntity<LoginResponse> register(@Valid @RequestBody UserRegistrationRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.register(request));
    }

    @PostMapping("/supabase-exchange")
    public ResponseEntity<LoginResponse> exchangeSupabase(@Valid @RequestBody SupabaseExchangeRequest request) {
        return ResponseEntity.ok(authService.exchangeSupabaseToken(request));
    }

    @PostMapping("/change-password")
    @SecurityRequirement(name = "bearerAuth")
    public ResponseEntity<Map<String, String>> changePassword(
            Authentication authentication,
            @Valid @RequestBody ChangePasswordRequest request
    ) {
        Long userId = Long.parseLong(authentication.getPrincipal().toString());
        authService.changePassword(userId, request);
        return ResponseEntity.ok(Map.of("message", "Password updated successfully."));
    }
}
