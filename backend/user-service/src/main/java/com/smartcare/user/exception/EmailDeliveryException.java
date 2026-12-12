package com.smartcare.user.exception;

/**
 * Thrown when outbound SMTP OTP delivery is unconfigured or fails.
 */
public class EmailDeliveryException extends RuntimeException {

    public EmailDeliveryException(String message) {
        super(message);
    }

    public EmailDeliveryException(String message, Throwable cause) {
        super(message, cause);
    }
}
