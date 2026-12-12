package com.smartcare.user.service;

import com.smartcare.user.config.JwtProperties;
import com.smartcare.user.dto.LoginRequest;
import com.smartcare.user.dto.LoginResponse;
import com.smartcare.user.dto.OtpEmailRequest;
import com.smartcare.user.dto.PasswordResetConfirmRequest;
import com.smartcare.user.dto.SupabaseExchangeRequest;
import com.smartcare.user.dto.VerifiedRegistrationRequest;
import com.smartcare.user.entity.EmailOtp;
import com.smartcare.user.entity.OtpPurpose;
import com.smartcare.user.entity.Role;
import com.smartcare.user.entity.User;
import com.smartcare.user.exception.DuplicateEmailException;
import com.smartcare.user.exception.InvalidCredentialsException;
import com.smartcare.user.exception.OtpVerificationException;
import com.smartcare.user.repository.EmailOtpRepository;
import com.smartcare.user.repository.UserRepository;
import com.smartcare.user.security.JwtService;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    private static final String TEST_SECRET = "test-only-jwt-secret-key-with-at-least-32-bytes!";
    private static final String TEST_SUPABASE_SECRET = "supabase-test-secret-with-at-least-32-bytes!";

    @Mock
    private UserRepository userRepository;

    @Mock
    private EmailOtpRepository emailOtpRepository;

    private AtomicReference<String> capturedOtpCode;
    private AtomicReference<EmailOtp> storedOtp;
    private PasswordEncoder passwordEncoder;
    private JwtService jwtService;
    private EmailOtpService emailOtpService;
    private AuthService authService;

    @BeforeEach
    void setUp() {
        passwordEncoder = new BCryptPasswordEncoder();
        JwtProperties properties = new JwtProperties();
        properties.setSecret(TEST_SECRET);
        properties.setExpirationMs(3_600_000L);
        jwtService = new JwtService(properties);
        capturedOtpCode = new AtomicReference<>();
        storedOtp = new AtomicReference<>();
        OtpMailSender testMailSender = new OtpMailSender() {
            @Override
            public boolean isConfigured() {
                return true;
            }

            @Override
            public void sendOtpEmail(String toEmail, OtpPurpose purpose, String otpCode, int ttlMinutes) {
                capturedOtpCode.set(otpCode);
            }
        };
        emailOtpService = new EmailOtpService(emailOtpRepository, testMailSender, TEST_SECRET);
        authService = new AuthService(
                userRepository,
                passwordEncoder,
                jwtService,
                emailOtpService,
                TEST_SUPABASE_SECRET,
                "https://smartcare-project.supabase.co",
                "authenticated"
        );
    }

    @Test
    void login_validCredentials_returnsTokenAndSafeUserSummary() {
        String hash = passwordEncoder.encode("SmartCare@123");
        User user = new User("Arun Kumar", "arun.phase3@example.com", "+91-9876543210", hash);
        user.setId(15L);

        when(userRepository.findByEmail("arun.phase3@example.com")).thenReturn(Optional.of(user));

        LoginResponse response = authService.login(new LoginRequest("arun.phase3@example.com", "SmartCare@123"));

        assertNotNull(response.accessToken());
        assertTrue(jwtService.isTokenValid(response.accessToken()));
        assertEquals(15L, jwtService.extractUserId(response.accessToken()));
        assertEquals("Bearer", response.tokenType());
        assertEquals(3600L, response.expiresIn());
        assertEquals(15L, response.user().id());
        assertEquals("Arun Kumar", response.user().fullName());
        assertEquals("arun.phase3@example.com", response.user().email());
        verify(userRepository, never()).save(any());
    }

    @Test
    void login_uppercaseEmail_normalizesAndSucceeds() {
        String hash = passwordEncoder.encode("SmartCare@123");
        User user = new User("Arun Kumar", "arun.phase3@example.com", null, hash);
        user.setId(15L);

        when(userRepository.findByEmail("arun.phase3@example.com")).thenReturn(Optional.of(user));

        LoginResponse response = authService.login(new LoginRequest("ARUN.PHASE3@EXAMPLE.COM", "SmartCare@123"));

        assertNotNull(response.accessToken());
        assertEquals("arun.phase3@example.com", response.user().email());
    }

    @Test
    void login_incorrectPassword_throwsInvalidCredentialsException() {
        String hash = passwordEncoder.encode("SmartCare@123");
        User user = new User("Arun Kumar", "arun.phase3@example.com", null, hash);
        user.setId(15L);

        when(userRepository.findByEmail("arun.phase3@example.com")).thenReturn(Optional.of(user));

        InvalidCredentialsException ex = assertThrows(
                InvalidCredentialsException.class,
                () -> authService.login(new LoginRequest("arun.phase3@example.com", "WrongPassword!"))
        );
        assertEquals("Invalid email or password.", ex.getMessage());
    }

    @Test
    void login_unregisteredEmail_throwsGenericInvalidCredentialsException() {
        when(userRepository.findByEmail("unknown@example.com")).thenReturn(Optional.empty());

        InvalidCredentialsException ex = assertThrows(
                InvalidCredentialsException.class,
                () -> authService.login(new LoginRequest("unknown@example.com", "SmartCare@123"))
        );
        assertEquals("Invalid email or password.", ex.getMessage());
    }

    @Test
    void login_passwordExceeding72Bytes_throwsInvalidCredentialsSafely() {
        String hash = passwordEncoder.encode("SmartCare@123");
        User user = new User("Arun Kumar", "arun.phase3@example.com", null, hash);
        user.setId(15L);

        when(userRepository.findByEmail("arun.phase3@example.com")).thenReturn(Optional.of(user));

        assertThrows(
                InvalidCredentialsException.class,
                () -> authService.login(new LoginRequest("arun.phase3@example.com", "A".repeat(80)))
        );
    }

    @Test
    void register_newPatientWithValidOtp_savesAndReturnsLoginResponse() {
        when(userRepository.existsByEmail("new.patient@example.com")).thenReturn(false);
        when(emailOtpRepository.findFirstByEmailAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc("new.patient@example.com", OtpPurpose.REGISTER))
                .thenAnswer(inv -> Optional.ofNullable(storedOtp.get()));
        when(emailOtpRepository.save(any(EmailOtp.class))).thenAnswer(inv -> {
            EmailOtp otp = inv.getArgument(0);
            storedOtp.set(otp);
            return otp;
        });
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
            User u = invocation.getArgument(0);
            u.setId(21L);
            return u;
        });

        authService.requestRegistrationOtp(new OtpEmailRequest("New.Patient@Example.com"));
        assertNotNull(capturedOtpCode.get());

        LoginResponse response = authService.register(new VerifiedRegistrationRequest(
                "New Patient", "New.Patient@Example.com", "+91-9876543210", "SmartCare@123", capturedOtpCode.get()
        ));

        assertEquals(21L, response.user().id());
        assertEquals(Role.PATIENT, response.user().role());
        assertTrue(jwtService.isTokenValid(response.accessToken()));
    }

    @Test
    void register_invalidOtp_rejectsAccountCreationAndLocksAfterMaxAttempts() {
        when(userRepository.existsByEmail("locked@example.com")).thenReturn(false);
        when(emailOtpRepository.findFirstByEmailAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc("locked@example.com", OtpPurpose.REGISTER))
                .thenAnswer(inv -> Optional.ofNullable(storedOtp.get()));
        when(emailOtpRepository.save(any(EmailOtp.class))).thenAnswer(inv -> {
            EmailOtp otp = inv.getArgument(0);
            storedOtp.set(otp);
            return otp;
        });

        authService.requestRegistrationOtp(new OtpEmailRequest("locked@example.com"));
        String wrongCode = "000000".equals(capturedOtpCode.get()) ? "999999" : "000000";
        for (int i = 0; i < EmailOtpService.MAX_ATTEMPTS; i++) {
            assertThrows(OtpVerificationException.class, () -> authService.register(
                    new VerifiedRegistrationRequest("Locked User", "locked@example.com", null, "SmartCare@123", wrongCode)
            ));
        }
        assertNotNull(storedOtp.get().getConsumedAt());
        verify(userRepository, never()).save(any());
    }

    @Test
    void requestRegistrationOtp_duplicateEmail_throwsConflictWithoutSendingOtp() {
        when(userRepository.existsByEmail("existing@example.com")).thenReturn(true);
        assertThrows(DuplicateEmailException.class, () -> authService.requestRegistrationOtp(new OtpEmailRequest("existing@example.com")));
        verify(emailOtpRepository, never()).save(any());
    }

    @Test
    void passwordReset_validOtp_updatesPasswordHash() {
        User existing = new User("Reset Patient", "reset@example.com", null, passwordEncoder.encode("OldPass@123"));
        existing.setId(44L);
        when(userRepository.existsByEmail("reset@example.com")).thenReturn(true);
        when(userRepository.findByEmail("reset@example.com")).thenReturn(Optional.of(existing));
        when(emailOtpRepository.findFirstByEmailAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc("reset@example.com", OtpPurpose.PASSWORD_RESET))
                .thenAnswer(inv -> Optional.ofNullable(storedOtp.get()));
        when(emailOtpRepository.save(any(EmailOtp.class))).thenAnswer(inv -> {
            EmailOtp otp = inv.getArgument(0);
            storedOtp.set(otp);
            return otp;
        });
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        authService.requestPasswordResetOtp(new OtpEmailRequest("reset@example.com"));
        assertNotNull(capturedOtpCode.get());

        authService.confirmPasswordReset(new PasswordResetConfirmRequest("reset@example.com", capturedOtpCode.get(), "NewStrongPass@123"));
        assertTrue(passwordEncoder.matches("NewStrongPass@123", existing.getPasswordHash()));
    }

    @Test
    void exchangeSupabaseToken_validToken_issuesSmartCareJwt() {
        Instant now = Instant.now();
        String supaJwt = Jwts.builder()
                .subject("supa-uuid-123")
                .issuer("https://smartcare-project.supabase.co/auth/v1")
                .audience().add("authenticated").and()
                .claim("email", "supabase.user@example.com")
                .claim("role", "authenticated")
                .claim("is_anonymous", false)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(300)))
                .signWith(Keys.hmacShaKeyFor(TEST_SUPABASE_SECRET.getBytes(StandardCharsets.UTF_8)), Jwts.SIG.HS256)
                .compact();

        when(userRepository.findByEmail("supabase.user@example.com")).thenReturn(Optional.empty());
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
            User u = invocation.getArgument(0);
            u.setId(99L);
            return u;
        });

        LoginResponse response = authService.exchangeSupabaseToken(
                new SupabaseExchangeRequest(supaJwt, "Supabase Patient")
        );

        assertEquals(99L, response.user().id());
        assertEquals("Supabase Patient", response.user().fullName());
        assertTrue(jwtService.isTokenValid(response.accessToken()));
    }

    @Test
    void exchangeSupabaseToken_rejectsWrongIssuerAudienceAndAnonymousUser() {
        Instant now = Instant.now();
        String supaJwt = Jwts.builder()
                .subject("supa-uuid-123")
                .issuer("https://attacker-project.supabase.co/auth/v1")
                .audience().add("other-audience").and()
                .claim("email", "supabase.user@example.com")
                .claim("role", "authenticated")
                .claim("is_anonymous", true)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(300)))
                .signWith(Keys.hmacShaKeyFor(TEST_SUPABASE_SECRET.getBytes(StandardCharsets.UTF_8)), Jwts.SIG.HS256)
                .compact();

        assertThrows(InvalidCredentialsException.class, () -> authService.exchangeSupabaseToken(
                new SupabaseExchangeRequest(supaJwt, "Supabase Patient")
        ));
        verify(userRepository, never()).findByEmail(any());
    }
}
