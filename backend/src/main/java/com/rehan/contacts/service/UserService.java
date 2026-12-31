package com.rehan.contacts.service;

import com.rehan.contacts.dto.AuthResponse;
import com.rehan.contacts.dto.ChangePasswordRequest;
import com.rehan.contacts.dto.UserResponse;
import com.rehan.contacts.entity.User;
import com.rehan.contacts.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;

@Service
public class UserService {

    private static final Logger log = LoggerFactory.getLogger(UserService.class);
    private static final int MAX_PASSWORD_BYTES = 72;

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final IdentifierService identifierService;

    public UserService(UserRepository userRepository,
                       PasswordEncoder passwordEncoder,
                       JwtService jwtService,
                       IdentifierService identifierService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.identifierService = identifierService;
    }

    public UserResponse getById(Long userId) {
        User user = findUser(userId);

        return new UserResponse(
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                user.getPhone(),
                user.getFirstName(),
                user.getLastName()
        );
    }

    public AuthResponse changeUsername(Long userId, String requestedUsername) {
        String newUsername = requestedUsername.trim();
        if (newUsername.length() < 3 || newUsername.length() > 30) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Username must be 3 to 30 characters");
        }

        identifierService.runLocked(() -> {
            User user = findUser(userId);

            if (newUsername.equals(user.getUsername())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This is already your username");
            }
            identifierService.replace(user, user.getUsername(), newUsername, "Username already taken");

            user.setUsername(newUsername);
            try {
                userRepository.saveAndFlush(user);
            } catch (DataIntegrityViolationException ex) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Username already taken", ex);
            }
        });

        log.info("Username updated: userId={}", userId);
        return new AuthResponse(jwtService.generateToken(userId));
    }

    @Transactional
    public void changePassword(Long userId, ChangePasswordRequest req) {
        if (req.newPassword().getBytes(StandardCharsets.UTF_8).length > MAX_PASSWORD_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password is too long, use a shorter one");
        }

        User user = findUser(userId);

        if (!passwordEncoder.matches(req.currentPassword(), user.getPassword())) {
            log.warn("Password change failed (wrong current password): userId={}", userId);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Current password is wrong");
        }
        if (passwordEncoder.matches(req.newPassword(), user.getPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The new password must be different");
        }

        user.setPassword(passwordEncoder.encode(req.newPassword()));
        userRepository.save(user);
        logAfterCommit(() -> log.info("Password updated: userId={}", userId));
    }

    private void logAfterCommit(Runnable action) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    action.run();
                }
            });
        } else {
            action.run();
        }
    }

    private User findUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }
}
