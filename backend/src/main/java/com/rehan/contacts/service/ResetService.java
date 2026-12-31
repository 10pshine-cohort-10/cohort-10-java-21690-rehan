package com.rehan.contacts.service;

import com.rehan.contacts.dto.ResetApplyRequest;
import com.rehan.contacts.dto.ResetRequest;
import com.rehan.contacts.dto.VerifyRequest;
import com.rehan.contacts.entity.ResetCode;
import com.rehan.contacts.entity.User;
import com.rehan.contacts.repository.ResetCodeRepository;
import com.rehan.contacts.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Locale;
import java.util.Optional;

@Service
public class ResetService {

    private static final Logger log = LoggerFactory.getLogger(ResetService.class);
    private static final SecureRandom random = new SecureRandom();

    private static final int CODE_MINUTES = 5;
    private static final int RESEND_WAIT_SECONDS = 60;
    private static final int MAX_CODE_ATTEMPTS = 5;
    private static final int MAX_REQUESTS_PER_WINDOW = 5;
    private static final int WINDOW_MINUTES = 60;
    private static final int MAX_PASSWORD_BYTES = 72;

    private final UserRepository userRepository;
    private final ResetCodeRepository resetCodeRepository;
    private final PasswordEncoder passwordEncoder;
    private final IdentifierService identifierService;
    private final CodeDeliveryService codeDeliveryService;

    public ResetService(UserRepository userRepository,
                        ResetCodeRepository resetCodeRepository,
                        PasswordEncoder passwordEncoder,
                        IdentifierService identifierService,
                        CodeDeliveryService codeDeliveryService) {
        this.userRepository = userRepository;
        this.resetCodeRepository = resetCodeRepository;
        this.passwordEncoder = passwordEncoder;
        this.identifierService = identifierService;
        this.codeDeliveryService = codeDeliveryService;
    }

    public void requestReset(ResetRequest req) {
        String code = String.format(Locale.ROOT, "%05d", random.nextInt(100000));
        String hashedCode = passwordEncoder.encode(code);

        User[] targetUser = new User[1];
        Long[] savedCodeId = new Long[1];

        identifierService.runLocked(() -> {
            Optional<User> matchedOpt = identifierService.findByIdentifier(req.identifier().trim());
            if (matchedOpt.isEmpty()) {
                log.info("Reset request ignored: no matching account");
                return;
            }
            Optional<User> lockedOpt = userRepository.findByIdForUpdate(matchedOpt.get().getId());
            if (lockedOpt.isEmpty()) {
                log.info("Reset request ignored: account removed before lock");
                return;
            }
            User user = lockedOpt.get();
            if (!user.isVerified()) {
                log.info("Reset request ignored: unverified user id {}", user.getId());
                return;
            }

            LocalDateTime now = LocalDateTime.now();
            int requestCount = 1;
            LocalDateTime windowStartedAt = now;

            Optional<ResetCode> lastOpt = resetCodeRepository.findTopByUserOrderByIdDesc(user);
            if (lastOpt.isPresent()) {
                ResetCode last = lastOpt.get();
                LocalDateTime allowedAt = last.getCreatedAt().plusSeconds(RESEND_WAIT_SECONDS);
                if (allowedAt.isAfter(now)) {
                    log.info("Reset request throttled (resend wait) for user id {}", user.getId());
                    return;
                }

                LocalDateTime prevStart = last.getWindowStartedAt() != null
                        ? last.getWindowStartedAt()
                        : last.getCreatedAt();
                int prevCount = last.getRequestCount() != null ? last.getRequestCount() : 1;

                if (prevStart.plusMinutes(WINDOW_MINUTES).isAfter(now)) {
                    if (prevCount >= MAX_REQUESTS_PER_WINDOW) {
                        log.info("Reset request throttled (hourly limit) for user id {}", user.getId());
                        return;
                    }
                    requestCount = prevCount + 1;
                    windowStartedAt = prevStart;
                }
            }

            ResetCode rc = new ResetCode();
            rc.setCode(hashedCode);
            rc.setUser(user);
            rc.setCreatedAt(now);
            rc.setExpiresAt(now.plusMinutes(CODE_MINUTES));
            rc.setAttempts(0);
            rc.setRequestCount(requestCount);
            rc.setWindowStartedAt(windowStartedAt);
            ResetCode saved = resetCodeRepository.saveAndFlush(rc);

            targetUser[0] = user;
            savedCodeId[0] = saved.getId();
        });

        if (targetUser[0] == null) {
            return;
        }

        User user = targetUser[0];
        Long codeId = savedCodeId[0];
        try {
            codeDeliveryService.sendResetCode(user, code);
        } catch (RuntimeException ex) {
            log.error("Failed to deliver reset code for user id {}", user.getId(), ex);
            cleanupFailedReset(user.getId(), codeId);
            return;
        }
        cleanupOlderResetCodes(user.getId(), codeId);
    }

    private void cleanupFailedReset(Long userId, Long codeId) {
        try {
            identifierService.runLocked(() -> userRepository.findByIdForUpdate(userId).ifPresent(user ->
                    resetCodeRepository.findById(codeId).ifPresent(rc -> {
                        if (rc.getUser().getId().equals(user.getId()) && rc.getConsumedAt() == null) {
                            resetCodeRepository.delete(rc);
                            resetCodeRepository.flush();
                        }
                    })
            ));
        } catch (RuntimeException cleanupEx) {
            log.error("Failed to restore reset state after delivery failure: userId={}", userId, cleanupEx);
        }
    }

    private void cleanupOlderResetCodes(Long userId, Long keepCodeId) {
        try {
            identifierService.runLocked(() -> userRepository.findByIdForUpdate(userId)
                    .ifPresent(user -> resetCodeRepository.deleteByUserAndIdLessThan(user, keepCodeId)));
        } catch (RuntimeException cleanupEx) {
            log.warn("Failed to remove older reset codes: userId={}", userId, cleanupEx);
        }
    }

    @Transactional(noRollbackFor = ResponseStatusException.class)
    public void verifyResetCode(VerifyRequest req) {
        Optional<User> userOpt = identifierService.findByIdentifier(req.identifier().trim());
        if (userOpt.isEmpty()) {
            log.info("Reset verification failed: unknown identifier");
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Wrong code");
        }
        ResetCode saved = findResetCode(userOpt.get());
        validateCode(saved, req.code());
        log.info("Reset code verified: userId={}", userOpt.get().getId());
    }

    public void applyReset(ResetApplyRequest req) {
        String newUsername = blankToNull(req.newUsername());
        String newEmail = blankToNull(req.newEmail());
        String newPassword = (req.newPassword() == null || req.newPassword().isEmpty())
                ? null
                : req.newPassword();

        if (newUsername == null && newEmail == null && newPassword == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose at least one detail to update");
        }
        if (newUsername != null && (newUsername.length() < 3 || newUsername.length() > 30)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Username must be 3 to 30 characters");
        }
        if (newPassword != null && newPassword.getBytes(StandardCharsets.UTF_8).length > MAX_PASSWORD_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password is too long, use a shorter one");
        }

        String hashedPassword = newPassword != null ? passwordEncoder.encode(newPassword) : null;

        ResponseStatusException[] validationError = new ResponseStatusException[1];
        Long[] updatedUserId = new Long[1];

        identifierService.runLocked(() -> {
            User matched = findUser(req.identifier());
            User user = userRepository.findByIdForUpdate(matched.getId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
            ResetCode saved = findResetCode(user);
            try {
                validateCode(saved, req.code());
            } catch (ResponseStatusException ex) {
                validationError[0] = ex;
                return;
            }

            if (newUsername != null) {
                identifierService.replace(user, user.getUsername(), newUsername, "Username already taken");
                user.setUsername(newUsername);
            }

            if (newEmail != null) {
                identifierService.replace(user, user.getEmail(), newEmail, "Email already registered");
                user.setEmail(newEmail);
            }

            if (newPassword != null) {
                if (passwordEncoder.matches(newPassword, user.getPassword())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The new password must be different");
                }
                user.setPassword(hashedPassword);
            }

            try {
                userRepository.saveAndFlush(user);
            } catch (DataIntegrityViolationException ex) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Identifier already in use", ex);
            }
            saved.setConsumedAt(LocalDateTime.now());
            resetCodeRepository.save(saved);
            updatedUserId[0] = user.getId();
        });

        if (validationError[0] != null) {
            throw validationError[0];
        }
        log.info("Credentials reset applied: userId={}", updatedUserId[0]);
    }

    private User findUser(String identifier) {
        return identifierService.findByIdentifier(identifier.trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }

    private ResetCode findResetCode(User user) {
        return resetCodeRepository.findFirstByUserOrderByIdDesc(user)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "No reset code found. Ask for a new code"
                ));
    }

    private void validateCode(ResetCode saved, String rawCode) {
        if (saved.getConsumedAt() != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No reset code found. Ask for a new code");
        }
        if (saved.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Code expired. Ask for a new code");
        }
        if (saved.getAttempts() >= MAX_CODE_ATTEMPTS) {
            throw new ResponseStatusException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Too many wrong tries. Ask for a new code"
            );
        }
        if (!passwordEncoder.matches(rawCode, saved.getCode())) {
            saved.setAttempts(saved.getAttempts() + 1);
            resetCodeRepository.save(saved);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Wrong code");
        }
    }

    private String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}
