package com.rehan.contacts.service;

import com.rehan.contacts.entity.User;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.http.HttpStatus;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
@ConditionalOnExpression("!'${spring.mail.host:}'.isBlank()")
public class EmailCodeDeliveryService implements CodeDeliveryService {

    private static final Logger log = LoggerFactory.getLogger(EmailCodeDeliveryService.class);
    private static final String SENDER_NAME = "Contact Management System";

    private final JavaMailSender mailSender;
    private final String fromAddress;

    public EmailCodeDeliveryService(JavaMailSender mailSender,
                                    @Value("${app.mail.from:${spring.mail.username:}}") String fromAddress) {
        this.mailSender = mailSender;
        this.fromAddress = sanitizeLine(fromAddress);
    }

    @Override
    public void sendVerificationCode(User user, String code) {
        String name = recipientName(user);
        String body = "Hi " + name + ",\n\n"
                + "Welcome to Contact Management System!\n\n"
                + "Your 5-digit verification code is: " + code + "\n\n"
                + "This code expires in 5 minutes. Enter it on the verification screen to activate your account.\n\n"
                + "If you did not create an account, you can safely ignore this email.\n\n"
                + "Thanks,\n"
                + SENDER_NAME;
        sendEmail(user, "Welcome to Contact Management System - Verify your account", body, "verification");
    }

    @Override
    public void sendResetCode(User user, String code) {
        String name = recipientName(user);
        String body = "Hi " + name + ",\n\n"
                + "We received a request to reset your Contact Management System account credentials.\n\n"
                + "Your 5-digit reset code is: " + code + "\n\n"
                + "This code expires in 5 minutes. Enter it in the reset dialog to update your username, email, or password.\n\n"
                + "If you did not request this change, you can safely ignore this email and your account will remain unchanged.\n\n"
                + "Thanks,\n"
                + SENDER_NAME;
        sendEmail(user, "Contact Management System - Reset your credentials", body, "reset");
    }

    private void sendEmail(User user, String subject, String body, String kind) {
        String recipient = sanitizeLine(user.getEmail());
        if (recipient.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "An email address is required to receive verification codes"
            );
        }
        if (fromAddress.isBlank()) {
            throw new IllegalStateException("Mail sender address is not configured");
        }
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(formatFromAddress());
        message.setTo(recipient);
        message.setSubject(subject);
        message.setText(body);
        mailSender.send(message);
        log.info("Sent {} code email: userId={}", kind, user.getId());
    }

    private String formatFromAddress() {
        if (fromAddress.contains("<")) {
            return fromAddress;
        }
        return SENDER_NAME + " <" + fromAddress + ">";
    }

    private String recipientName(User user) {
        String first = sanitizeLine(user.getFirstName());
        if (!first.isBlank()) {
            return first;
        }
        String username = sanitizeLine(user.getUsername());
        return username.isBlank() ? "there" : username;
    }

    private String sanitizeLine(String value) {
        if (value == null) {
            return "";
        }
        return value.replaceAll("[\\r\\n]+", " ").trim();
    }
}
