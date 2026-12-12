package com.smartcare.user.controller;

import com.smartcare.user.dto.ChangePasswordRequest;
import com.smartcare.user.dto.LoginRequest;
import com.smartcare.user.dto.LoginResponse;
import com.smartcare.user.dto.OtpEmailRequest;
import com.smartcare.user.dto.PasswordResetConfirmRequest;
import com.smartcare.user.dto.SupabaseExchangeRequest;
import com.smartcare.user.dto.VerifiedRegistrationRequest;
import com.smartcare.user.service.AuthService;
import com.smartcare.user.service.EmailOtpService;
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

    @PostMapping("/register/request-otp")
    public ResponseEntity<Map<String, Object>> requestRegistrationOtp(@Valid @RequestBody OtpEmailRequest request) {
        authService.requestRegistrationOtp(request);
        return ResponseEntity.ok(Map.of(
                "message", "A 6-digit verification code has been sent to your email.",
                "expiresInSeconds", EmailOtpService.OTP_TTL_MINUTES * 60
        ));
    }

    @PostMapping("/register")
    public ResponseEntity<LoginResponse> register(@Valid @RequestBody VerifiedRegistrationRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.register(request));
    }

    @PostMapping("/password-reset/request-otp")
    public ResponseEntity<Map<String, Object>> requestPasswordResetOtp(@Valid @RequestBody OtpEmailRequest request) {
        authService.requestPasswordResetOtp(request);
        return ResponseEntity.ok(Map.of(
                "message", "If an account exists for that email, a 6-digit reset code has been sent.",
                "expiresInSeconds", EmailOtpService.OTP_TTL_MINUTES * 60
        ));
    }

    @PostMapping("/password-reset/confirm")
    public ResponseEntity<Map<String, String>> confirmPasswordReset(
            @Valid @RequestBody PasswordResetConfirmRequest request
    ) {
        authService.confirmPasswordReset(request);
        return ResponseEntity.ok(Map.of("message", "Password has been reset successfully. You can now sign in."));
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
