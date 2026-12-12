package com.smartcare.user.service;

import com.smartcare.user.entity.OtpPurpose;
import com.smartcare.user.exception.EmailDeliveryException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.net.ssl.SNIHostName;
import javax.net.ssl.SSLParameters;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;
import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Base64;
import java.util.List;
import java.util.Locale;

/**
 * Zero-dependency Java 17 SMTP client supporting implicit TLS (465) and STARTTLS (587)
 * with HTTPS-equivalent hostname verification.
 */
@Service
public class SmtpOtpMailSender implements OtpMailSender {

    private static final Logger log = LoggerFactory.getLogger(SmtpOtpMailSender.class);
    private static final int TIMEOUT_MS = 10_000;

    private final String host;
    private final int port;
    private final boolean useSsl;
    private final boolean useStarttls;
    private final String username;
    private final String password;
    private final String fromAddress;
    private final String fromName;

    public SmtpOtpMailSender(
            @Value("${smtp.host:}") String host,
            @Value("${smtp.port:465}") int port,
            @Value("${smtp.use-ssl:true}") boolean useSsl,
            @Value("${smtp.use-starttls:false}") boolean useStarttls,
            @Value("${smtp.username:}") String username,
            @Value("${smtp.password:}") String password,
            @Value("${smtp.from:}") String fromAddress,
            @Value("${smtp.from-name:SmartCare Healthcare}") String fromName
    ) {
        this.host = host != null ? host.trim() : "";
        this.port = port;
        this.useSsl = useSsl;
        this.useStarttls = useStarttls;
        this.username = username != null ? username.trim() : "";
        String rawPwd = password != null ? password.trim() : "";
        if (this.host.toLowerCase(Locale.ROOT).endsWith("gmail.com")
                && rawPwd.replace(" ", "").length() == 16) {
            rawPwd = rawPwd.replace(" ", "");
        }
        this.password = rawPwd;
        String resolvedFrom = (fromAddress != null && !fromAddress.isBlank()) ? fromAddress.trim() : this.username;
        this.fromAddress = resolvedFrom;
        this.fromName = (fromName != null && !fromName.isBlank()) ? fromName.trim() : "SmartCare Healthcare";
    }

    @Override
    public boolean isConfigured() {
        return !host.isBlank() && !username.isBlank() && !password.isBlank() && !fromAddress.isBlank();
    }

    @Override
    public void sendOtpEmail(String toEmail, OtpPurpose purpose, String otpCode, int ttlMinutes) {
        if (!isConfigured()) {
            throw new EmailDeliveryException("Email OTP delivery is unavailable: SMTP credentials are not configured.");
        }

        String subject = purpose == OtpPurpose.REGISTER
                ? "SmartCare Email Verification Code"
                : "SmartCare Password Reset Verification Code";

        String actionText = purpose == OtpPurpose.REGISTER
                ? "complete your SmartCare account registration"
                : "reset your SmartCare account password";

        String body = "Hello,\r\n\r\n"
                + "Use the 6-digit verification code below to " + actionText + ":\r\n\r\n"
                + "    " + otpCode + "\r\n\r\n"
                + "This code expires in " + ttlMinutes + " minutes. If you did not request this, you can safely ignore this email.\r\n\r\n"
                + "- SmartCare Healthcare Navigation\r\n";

        try {
            if (useSsl || (!useStarttls && port == 465)) {
                try (SSLSocket ssl = createVerifiedSslSocket(null)) {
                    ssl.startHandshake();
                    deliverSmtpMessage(ssl, toEmail, subject, body, false);
                }
            } else {
                try (Socket plain = new Socket()) {
                    plain.connect(new InetSocketAddress(host, port), TIMEOUT_MS);
                    plain.setSoTimeout(TIMEOUT_MS);
                    if (useStarttls || port == 587) {
                        deliverSmtpMessage(plain, toEmail, subject, body, true);
                    } else {
                        deliverSmtpMessage(plain, toEmail, subject, body, false);
                    }
                }
            }
        } catch (EmailDeliveryException ex) {
            throw ex;
        } catch (Exception ex) {
            log.warn("Failed to deliver OTP email via {}:{} ({})", host, port, ex.getClass().getSimpleName());
            throw new EmailDeliveryException("Unable to deliver verification email right now. Please check SMTP configuration.", ex);
        }
    }

    private SSLSocket createVerifiedSslSocket(Socket underlying) throws IOException {
        SSLSocketFactory factory = (SSLSocketFactory) SSLSocketFactory.getDefault();
        SSLSocket ssl;
        if (underlying != null) {
            ssl = (SSLSocket) factory.createSocket(underlying, host, port, true);
        } else {
            Socket plain = new Socket();
            plain.connect(new InetSocketAddress(host, port), TIMEOUT_MS);
            plain.setSoTimeout(TIMEOUT_MS);
            ssl = (SSLSocket) factory.createSocket(plain, host, port, true);
        }
        SSLParameters params = ssl.getSSLParameters();
        params.setEndpointIdentificationAlgorithm("HTTPS");
        params.setServerNames(List.of(new SNIHostName(host)));
        ssl.setSSLParameters(params);
        ssl.setSoTimeout(TIMEOUT_MS);
        return ssl;
    }

    private void deliverSmtpMessage(
            Socket initialSocket,
            String toEmail,
            String subject,
            String textBody,
            boolean upgradeWithStartTls
    ) throws IOException {
        Socket activeSocket = initialSocket;
        BufferedReader reader = new BufferedReader(new InputStreamReader(activeSocket.getInputStream(), StandardCharsets.UTF_8));
        BufferedWriter writer = new BufferedWriter(new OutputStreamWriter(activeSocket.getOutputStream(), StandardCharsets.UTF_8));

        expectCode(readReply(reader), 220, "SMTP greeting failed");
        String ehloReply = sendCommand(writer, reader, "EHLO smartcare.local", 250, "EHLO failed");

        if (upgradeWithStartTls) {
            sendCommand(writer, reader, "STARTTLS", 220, "STARTTLS negotiation failed");
            SSLSocket upgraded = createVerifiedSslSocket(activeSocket);
            upgraded.startHandshake();
            activeSocket = upgraded;
            reader = new BufferedReader(new InputStreamReader(activeSocket.getInputStream(), StandardCharsets.UTF_8));
            writer = new BufferedWriter(new OutputStreamWriter(activeSocket.getOutputStream(), StandardCharsets.UTF_8));
            ehloReply = sendCommand(writer, reader, "EHLO smartcare.local", 250, "Post-TLS EHLO failed");
        }

        if (ehloReply.toUpperCase(Locale.ROOT).contains("LOGIN")) {
            sendCommand(writer, reader, "AUTH LOGIN", 334, "SMTP AUTH LOGIN failed");
            sendCommand(writer, reader, Base64.getEncoder().encodeToString(username.getBytes(StandardCharsets.UTF_8)), 334, "SMTP username rejected");
            sendCommand(writer, reader, Base64.getEncoder().encodeToString(password.getBytes(StandardCharsets.UTF_8)), 235, "SMTP authentication failed");
        } else {
            String plainToken = Base64.getEncoder().encodeToString(("\0" + username + "\0" + password).getBytes(StandardCharsets.UTF_8));
            sendCommand(writer, reader, "AUTH PLAIN " + plainToken, 235, "SMTP authentication failed");
        }

        String safeFrom = sanitizeHeaderValue(fromAddress);
        String safeTo = sanitizeHeaderValue(toEmail);
        sendCommand(writer, reader, "MAIL FROM:<" + safeFrom + ">", 250, "SMTP MAIL FROM rejected");
        sendCommand(writer, reader, "RCPT TO:<" + safeTo + ">", 250, "SMTP RCPT TO rejected");
        sendCommand(writer, reader, "DATA", 354, "SMTP DATA rejected");

        String safeSubject = sanitizeHeaderValue(subject);
        String safeFromName = sanitizeHeaderValue(fromName).replace("\"", "");
        String dateHeader = DateTimeFormatter.RFC_1123_DATE_TIME.format(ZonedDateTime.now());

        StringBuilder mime = new StringBuilder();
        mime.append("From: \"").append(safeFromName).append("\" <").append(safeFrom).append(">\r\n");
        mime.append("To: <").append(safeTo).append(">\r\n");
        mime.append("Subject: ").append(safeSubject).append("\r\n");
        mime.append("Date: ").append(dateHeader).append("\r\n");
        mime.append("MIME-Version: 1.0\r\n");
        mime.append("Content-Type: text/plain; charset=UTF-8\r\n\r\n");

        for (String line : textBody.split("\r?\n", -1)) {
            if (line.startsWith(".")) {
                mime.append('.');
            }
            mime.append(line).append("\r\n");
        }
        mime.append(".\r\n");

        writer.write(mime.toString());
        writer.flush();
        expectCode(readReply(reader), 250, "SMTP message submission failed");

        try {
            writer.write("QUIT\r\n");
            writer.flush();
        } catch (IOException ignored) {
            // Connection may close cleanly after 250 OK.
        }
    }

    private String sendCommand(
            BufferedWriter writer,
            BufferedReader reader,
            String cmd,
            int expectedCode,
            String errorMsg
    ) throws IOException {
        writer.write(cmd);
        writer.write("\r\n");
        writer.flush();
        SmtpReply reply = readReply(reader);
        expectCode(reply, expectedCode, errorMsg);
        return reply.text;
    }

    private void expectCode(SmtpReply reply, int expectedCode, String errorMsg) {
        if (reply.code != expectedCode) {
            throw new EmailDeliveryException(errorMsg + " (SMTP " + reply.code + ").");
        }
    }

    private SmtpReply readReply(BufferedReader reader) throws IOException {
        StringBuilder full = new StringBuilder();
        int code = -1;
        String line;
        while ((line = reader.readLine()) != null) {
            full.append(line).append('\n');
            if (line.length() >= 3 && Character.isDigit(line.charAt(0)) && Character.isDigit(line.charAt(1)) && Character.isDigit(line.charAt(2))) {
                code = Integer.parseInt(line.substring(0, 3));
                if (line.length() == 3 || line.charAt(3) == ' ') {
                    break;
                }
            } else {
                break;
            }
        }
        if (code < 0) {
            throw new EmailDeliveryException("SMTP server closed connection unexpectedly.");
        }
        return new SmtpReply(code, full.toString());
    }

    private static String sanitizeHeaderValue(String value) {
        return value == null ? "" : value.replace("\r", "").replace("\n", "").trim();
    }

    private record SmtpReply(int code, String text) {
    }
}
