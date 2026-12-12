package com.smartcare.user.service;

import com.smartcare.user.entity.OtpPurpose;

/**
 * Abstraction for dispatching single-use email OTP messages.
 */
public interface OtpMailSender {

    boolean isConfigured();

    void sendOtpEmail(String toEmail, OtpPurpose purpose, String otpCode, int ttlMinutes);
}
