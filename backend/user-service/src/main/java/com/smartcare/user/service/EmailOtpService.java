package com.smartcare.user.service;

import com.smartcare.user.entity.EmailOtp;
import com.smartcare.user.entity.OtpPurpose;
import com.smartcare.user.exception.OtpVerificationException;
import com.smartcare.user.exception.RateLimitExceededException;
import com.smartcare.user.repository.EmailOtpRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Optional;

/**
 * Generates, hashes, rate-limits, and verifies single-use 6-digit email OTP challenges.
 */
@Service
public class EmailOtpService {

    public static final int OTP_TTL_MINUTES = 10;
    public static final int COOLDOWN_SECONDS = 30;
    public static final int MAX_ATTEMPTS = 5;

    private final EmailOtpRepository emailOtpRepository;
    private final OtpMailSender otpMailSender;
    private final byte[] hmacKey;
    private final SecureRandom secureRandom = new SecureRandom();

    public EmailOtpService(
            EmailOtpRepository emailOtpRepository,
            OtpMailSender otpMailSender,
            @Value("${jwt.secret}") String jwtSecret
    ) {
        this.emailOtpRepository = emailOtpRepository;
        this.otpMailSender = otpMailSender;
        this.hmacKey = jwtSecret.getBytes(StandardCharsets.UTF_8);
    }

    @Transactional
    public void issueOtp(String rawEmail, OtpPurpose purpose) {
        String email = normalizeEmail(rawEmail);
        Instant now = Instant.now();

        Optional<EmailOtp> existingOpt = emailOtpRepository
                .findFirstByEmailAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc(email, purpose);
        if (existingOpt.isPresent()) {
            EmailOtp latest = existingOpt.get();
            if (latest.getCreatedAt() != null && latest.getCreatedAt().plusSeconds(COOLDOWN_SECONDS).isAfter(now)) {
                throw new RateLimitExceededException(
                        "Please wait " + COOLDOWN_SECONDS + " seconds before requesting another verification code."
                );
            }
            latest.setConsumedAt(now);
            emailOtpRepository.save(latest);
        }

        String code = String.format("%06d", secureRandom.nextInt(1_000_000));
        String otpHash = hashOtp(email, purpose, code);
        EmailOtp challenge = new EmailOtp(email, purpose, otpHash, now.plusSeconds(OTP_TTL_MINUTES * 60L));
        emailOtpRepository.save(challenge);

        otpMailSender.sendOtpEmail(email, purpose, code, OTP_TTL_MINUTES);
    }

    @Transactional(noRollbackFor = OtpVerificationException.class)
    public void verifyAndConsumeOtp(String rawEmail, OtpPurpose purpose, String rawCode) {
        String email = normalizeEmail(rawEmail);
        String code = rawCode != null ? rawCode.trim() : "";
        Instant now = Instant.now();

        EmailOtp otp = emailOtpRepository
                .findFirstByEmailAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc(email, purpose)
                .orElseThrow(() -> new OtpVerificationException(
                        "No active verification code was found. Request a new OTP and try again."
                ));

        if (!otp.getExpiresAt().isAfter(now)) {
            otp.setConsumedAt(now);
            emailOtpRepository.save(otp);
            throw new OtpVerificationException("Your verification code has expired. Please request a new OTP.");
        }

        if (otp.getAttempts() >= MAX_ATTEMPTS) {
            otp.setConsumedAt(now);
            emailOtpRepository.save(otp);
            throw new OtpVerificationException("Too many incorrect OTP attempts. Please request a new verification code.");
        }

        String expectedHash = otp.getOtpHash();
        String suppliedHash = hashOtp(email, purpose, code);
        boolean matched = MessageDigest.isEqual(
                expectedHash.getBytes(StandardCharsets.UTF_8),
                suppliedHash.getBytes(StandardCharsets.UTF_8)
        );

        if (!matched) {
            int nextAttempts = otp.getAttempts() + 1;
            otp.setAttempts(nextAttempts);
            if (nextAttempts >= MAX_ATTEMPTS) {
                otp.setConsumedAt(now);
            }
            emailOtpRepository.save(otp);
            int remaining = Math.max(0, MAX_ATTEMPTS - nextAttempts);
            throw new OtpVerificationException(
                    remaining > 0
                            ? "Invalid verification code (" + remaining + " attempt(s) remaining)."
                            : "Too many incorrect OTP attempts. Please request a new verification code."
            );
        }

        otp.setConsumedAt(now);
        emailOtpRepository.save(otp);
    }

    public boolean isMailConfigured() {
        return otpMailSender.isConfigured();
    }

    private String hashOtp(String email, OtpPurpose purpose, String otpCode) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(hmacKey, "HmacSHA256"));
            String payload = purpose.name() + "|" + email + "|" + otpCode;
            byte[] digest = mac.doFinal(payload.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("HMAC-SHA256 is unavailable.", ex);
        }
    }

    private static String normalizeEmail(String raw) {
        return raw == null ? "" : raw.trim().toLowerCase(Locale.ROOT);
    }
}
