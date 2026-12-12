package com.smartcare.user.exception;

/**
 * Thrown when an email OTP is missing, invalid, expired, or locked out after repeated failures.
 */
public class OtpVerificationException extends RuntimeException {

    public OtpVerificationException(String message) {
        super(message);
    }
}
