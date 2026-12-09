package com.smartcare.user.service;

import com.smartcare.user.dto.ChangePasswordRequest;
import com.smartcare.user.dto.LoginRequest;
import com.smartcare.user.dto.LoginResponse;
import com.smartcare.user.dto.SupabaseExchangeRequest;
import com.smartcare.user.dto.UserRegistrationRequest;
import com.smartcare.user.entity.Role;
import com.smartcare.user.entity.User;
import com.smartcare.user.exception.DuplicateEmailException;
import com.smartcare.user.exception.InvalidCredentialsException;
import com.smartcare.user.exception.UserNotFoundException;
import com.smartcare.user.repository.UserRepository;
import com.smartcare.user.security.JwtService;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

/**
 * Service layer responsible for authenticating users, registering sessions,
 * changing passwords, and issuing SmartCare JWT access tokens.
 */
@Service
public class AuthService {

    private static final int BCRYPT_MAX_BYTES = 72;

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final String supabaseJwtSecret;
    private final String supabaseUrl;
    private final String supabaseJwtAudience;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            @Value("${supabase.jwt-secret:}") String supabaseJwtSecret,
            @Value("${supabase.url:}") String supabaseUrl,
            @Value("${supabase.jwt-audience:authenticated}") String supabaseJwtAudience
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.supabaseJwtSecret = supabaseJwtSecret != null ? supabaseJwtSecret.trim() : "";
        this.supabaseUrl = supabaseUrl != null ? supabaseUrl.trim().replaceAll("/+$", "") : "";
        this.supabaseJwtAudience = supabaseJwtAudience != null ? supabaseJwtAudience.trim() : "";
    }

    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);

        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(InvalidCredentialsException::new);

        String storedHash = user.getPasswordHash();
        if (storedHash == null
                || request.password().getBytes(StandardCharsets.UTF_8).length > BCRYPT_MAX_BYTES
                || !passwordEncoder.matches(request.password(), storedHash)) {
            throw new InvalidCredentialsException();
        }

        return issueLoginResponse(user);
    }

    @Transactional
    public LoginResponse register(UserRegistrationRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new DuplicateEmailException(normalizedEmail);
        }
        String passwordHash = passwordEncoder.encode(request.password());
        User user = request.toEntity(normalizedEmail, passwordHash);
        user.setRole(Role.PATIENT);
        User saved = userRepository.save(user);
        return issueLoginResponse(saved);
    }

    @Transactional
    public void changePassword(Long userId, ChangePasswordRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException(userId));

        String storedHash = user.getPasswordHash();
        if (storedHash == null
                || request.currentPassword().getBytes(StandardCharsets.UTF_8).length > BCRYPT_MAX_BYTES
                || !passwordEncoder.matches(request.currentPassword(), storedHash)) {
            throw new InvalidCredentialsException();
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
    }

    @Transactional
    public LoginResponse exchangeSupabaseToken(SupabaseExchangeRequest request) {
        if (supabaseJwtSecret.getBytes(StandardCharsets.UTF_8).length < 32
                || supabaseUrl.isBlank()
                || supabaseJwtAudience.isBlank()) {
            throw new InvalidCredentialsException();
        }
        Claims claims;
        try {
            SecretKey key = Keys.hmacShaKeyFor(supabaseJwtSecret.getBytes(StandardCharsets.UTF_8));
            claims = Jwts.parser()
                    .verifyWith(key)
                    .build()
                    .parseSignedClaims(request.supabaseAccessToken().trim())
                    .getPayload();
        } catch (JwtException | IllegalArgumentException ex) {
            throw new InvalidCredentialsException();
        }

        String expectedIssuer = supabaseUrl + "/auth/v1";
        if (!expectedIssuer.equals(claims.getIssuer())
                || claims.getAudience() == null
                || !claims.getAudience().contains(supabaseJwtAudience)
                || !"authenticated".equals(claims.get("role", String.class))
                || !Boolean.FALSE.equals(claims.get("is_anonymous", Boolean.class))
                || claims.getSubject() == null
                || claims.getSubject().isBlank()) {
            throw new InvalidCredentialsException();
        }

        String rawEmail = claims.get("email", String.class);
        if (rawEmail == null || rawEmail.isBlank()) {
            throw new InvalidCredentialsException();
        }
        String normalizedEmail = rawEmail.trim().toLowerCase(Locale.ROOT);

        User user = userRepository.findByEmail(normalizedEmail).orElseGet(() -> {
            String fallbackName = (request.fullName() != null && !request.fullName().isBlank())
                    ? request.fullName().trim()
                    : normalizedEmail.substring(0, normalizedEmail.indexOf('@'));
            User created = new User(fallbackName, normalizedEmail, null);
            created.setRole(Role.PATIENT);
            return userRepository.save(created);
        });

        return issueLoginResponse(user);
    }

    private LoginResponse issueLoginResponse(User user) {
        String accessToken = jwtService.generateToken(user);
        long expiresInSeconds = jwtService.getExpirationMs() / 1000;
        return new LoginResponse(
                accessToken,
                "Bearer",
                expiresInSeconds,
                LoginResponse.UserSummary.fromEntity(user)
        );
    }
}
