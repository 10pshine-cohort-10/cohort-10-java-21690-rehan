package com.rehan.contacts.service;

import com.rehan.contacts.dto.AuthResponse;
import com.rehan.contacts.dto.LoginRequest;
import com.rehan.contacts.dto.RegisterRequest;
import com.rehan.contacts.dto.ResendRequest;
import com.rehan.contacts.dto.VerifyRequest;
import com.rehan.contacts.entity.User;
import com.rehan.contacts.entity.VerificationCode;
import com.rehan.contacts.exception.ResendWaitException;
import com.rehan.contacts.repository.UserRepository;
import com.rehan.contacts.repository.VerificationCodeRepository;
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
import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Pattern;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);
    private static final SecureRandom random = new SecureRandom();

    private static final int CODE_MINUTES = 5;
    private static final int RESEND_WAIT_SECONDS = 60;
    private static final int MAX_CODE_ATTEMPTS = 5;
    private static final int MAX_PASSWORD_BYTES = 72;
    private static final Pattern PHONE_PATTERN = Pattern.compile("^\\+?[0-9][0-9\\s\\-()]{5,18}[0-9]$");

    private final UserRepository userRepository;
    private final VerificationCodeRepository codeRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final IdentifierService identifierService;
    private final CodeDeliveryService codeDeliveryService;

    public AuthService(UserRepository userRepository,
                       VerificationCodeRepository codeRepository,
                       PasswordEncoder passwordEncoder,
                       JwtService jwtService,
                       IdentifierService identifierService,
                       CodeDeliveryService codeDeliveryService) {
        this.userRepository = userRepository;
        this.codeRepository = codeRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.identifierService = identifierService;
        this.codeDeliveryService = codeDeliveryService;
    }

    public void register(RegisterRequest req) {
        String email = blankToNull(req.email());
        String phone = blankToNull(req.phone());

        if (email == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email is required");
        }
        if (phone != null && !isValidPhone(phone)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a valid phone number");
        }
        if (req.password().getBytes(StandardCharsets.UTF_8).length > MAX_PASSWORD_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password is too long, use a shorter one");
        }

        String hashedPassword = passwordEncoder.encode(req.password());
        String code = generateCode();
        String hashedCode = passwordEncoder.encode(code);

        User[] created = new User[1];
        identifierService.runLocked(() -> created[0] = saveNewUser(req, email, phone, hashedPassword, hashedCode));

        User user = created[0];
        try {
            codeDeliveryService.sendVerificationCode(user, code);
        } catch (ResponseStatusException ex) {
            cleanupFailedRegistration(user.getId());
            throw ex;
        } catch (RuntimeException ex) {
            cleanupFailedRegistration(user.getId());
            log.error("Failed to deliver verification code: userId={}", user.getId(), ex);
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Could not send verification code. Please try again"
            );
        }
        log.info("User registered: userId={}", user.getId());
    }

    private User saveNewUser(RegisterRequest req, String email, String phone, String hashedPassword, String hashedCode) {
        if (identifierService.isTaken(req.username())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Username already taken");
        }
        if (identifierService.isTaken(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered");
        }
        if (phone != null && identifierService.isTaken(phone)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Phone already registered");
        }

        User user = new User();
        user.setUsername(req.username());
        user.setEmail(email);
        user.setPhone(phone);
        user.setPassword(hashedPassword);
        user.setFirstName(req.firstName());
        user.setLastName(req.lastName());
        try {
            userRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Identifier already in use", ex);
        }

        identifierService.reserve(user, req.username(), "Username already taken");
        identifierService.reserve(user, email, "Email already registered");
        if (phone != null) {
            identifierService.reserve(user, phone, "Phone already registered");
        }

        saveVerificationCode(user, hashedCode);
        return user;
    }

    @Transactional(noRollbackFor = ResponseStatusException.class)
    public void verify(VerifyRequest req) {
        User user = findByIdentifier(req.identifier())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        VerificationCode saved = codeRepository.findFirstByUserOrderByIdDesc(user)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "No code found. Ask for a new code"));

        if (saved.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Code expired. Ask for a new code");
        }
        if (saved.getAttempts() >= MAX_CODE_ATTEMPTS) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many wrong tries. Ask for a new code");
        }
        if (!passwordEncoder.matches(req.code(), saved.getCode())) {
            saved.setAttempts(saved.getAttempts() + 1);
            codeRepository.save(saved);
            log.warn("Verification failed (wrong code): userId={}, attempts={}", user.getId(), saved.getAttempts());
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Wrong code");
        }

        user.setVerified(true);
        userRepository.save(user);
        codeRepository.deleteByUser(user);
        Long userId = user.getId();
        logAfterCommit(() -> log.info("User verified: userId={}", userId));
    }

    public void resendCode(ResendRequest req) {
        String code = generateCode();
        String hashedCode = passwordEncoder.encode(code);

        User[] targetUser = new User[1];
        Long[] savedCodeId = new Long[1];
        String[] attachedEmail = new String[1];

        identifierService.runLocked(() -> {
            User matched = findByIdentifier(req.identifier().trim())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
            User user = userRepository.findByIdForUpdate(matched.getId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

            if (user.isVerified()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Account is already verified");
            }

            Optional<VerificationCode> last = codeRepository.findTopByUserOrderByIdDesc(user);
            if (last.isPresent()) {
                LocalDateTime sentAt = last.get().getExpiresAt().minusMinutes(CODE_MINUTES);
                LocalDateTime allowedAt = sentAt.plusSeconds(RESEND_WAIT_SECONDS);
                LocalDateTime now = LocalDateTime.now();
                if (allowedAt.isAfter(now)) {
                    long millis = Duration.between(now, allowedAt).toMillis();
                    throw new ResendWaitException((int) Math.ceil(millis / 1000.0));
                }
            }

            if (user.getEmail() == null || user.getEmail().isBlank()) {
                attachedEmail[0] = attachRecoveryEmail(user, req);
            }

            VerificationCode saved = saveVerificationCode(user, hashedCode);
            targetUser[0] = user;
            savedCodeId[0] = saved.getId();
        });

        User user = targetUser[0];
        try {
            codeDeliveryService.sendVerificationCode(user, code);
        } catch (ResponseStatusException ex) {
            cleanupFailedResend(user.getId(), savedCodeId[0], attachedEmail[0]);
            throw ex;
        } catch (RuntimeException ex) {
            cleanupFailedResend(user.getId(), savedCodeId[0], attachedEmail[0]);
            log.error("Failed to deliver verification code: userId={}", user.getId(), ex);
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Could not send verification code. Please try again"
            );
        }

        cleanupOlderVerificationCodes(user.getId(), savedCodeId[0]);
        if (attachedEmail[0] != null) {
            log.info("Recovery email attached: userId={}", user.getId());
        }
        log.info("Verification code resent: userId={}", user.getId());
    }

    public AuthResponse login(LoginRequest req) {
        User user = findByIdentifier(req.identifier())
                .orElseThrow(() -> {
                    log.warn("Login failed: unknown identifier");
                    return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials");
                });

        if (!passwordEncoder.matches(req.password(), user.getPassword())) {
            log.warn("Login failed (invalid credentials): userId={}", user.getId());
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials");
        }
        if (!user.isVerified()) {
            log.warn("Login failed (unverified account): userId={}", user.getId());
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Verify your account first");
        }

        log.info("User logged in: userId={}", user.getId());
        return new AuthResponse(jwtService.generateToken(user.getId()));
    }

    private String generateCode() {
        return String.format(Locale.ROOT, "%05d", random.nextInt(100000));
    }

    private VerificationCode saveVerificationCode(User user, String hashedCode) {
        VerificationCode vc = new VerificationCode();
        vc.setCode(hashedCode);
        vc.setUser(user);
        vc.setExpiresAt(LocalDateTime.now().plusMinutes(CODE_MINUTES));
        return codeRepository.saveAndFlush(vc);
    }

    private String attachRecoveryEmail(User user, ResendRequest req) {
        String recoveryEmail = blankToNull(req.email());
        String rawPassword = req.password();
        if (recoveryEmail == null || rawPassword == null || rawPassword.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "An email address and your password are required to verify this account"
            );
        }
        if (!passwordEncoder.matches(rawPassword, user.getPassword())) {
            log.warn("Email recovery failed (invalid credentials): userId={}", user.getId());
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials");
        }
        identifierService.reserve(user, recoveryEmail, "Email already registered");
        user.setEmail(recoveryEmail);
        try {
            userRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered", ex);
        }
        return recoveryEmail;
    }

    private void cleanupFailedRegistration(Long userId) {
        try {
            identifierService.runLocked(() -> userRepository.findByIdForUpdate(userId).ifPresent(user -> {
                if (!user.isVerified()) {
                    codeRepository.deleteByUser(user);
                    codeRepository.flush();
                    identifierService.releaseAll(user);
                    userRepository.delete(user);
                    userRepository.flush();
                }
            }));
        } catch (RuntimeException cleanupEx) {
            log.error("Failed to clean up unverified user after delivery failure: userId={}", userId, cleanupEx);
        }
    }

    private void cleanupFailedResend(Long userId, Long codeId, String attachedEmail) {
        try {
            identifierService.runLocked(() -> userRepository.findByIdForUpdate(userId).ifPresent(user -> {
                codeRepository.findById(codeId).ifPresent(vc -> {
                    codeRepository.delete(vc);
                    codeRepository.flush();
                });
                if (attachedEmail != null && !user.isVerified() && attachedEmail.equals(user.getEmail())) {
                    identifierService.release(user, attachedEmail);
                    user.setEmail(null);
                    userRepository.saveAndFlush(user);
                }
            }));
        } catch (RuntimeException cleanupEx) {
            log.error("Failed to clean up verification code after delivery failure: userId={}", userId, cleanupEx);
        }
    }

    private void cleanupOlderVerificationCodes(Long userId, Long keepCodeId) {
        try {
            identifierService.runLocked(() -> userRepository.findById(userId)
                    .ifPresent(user -> codeRepository.deleteByUserAndIdNot(user, keepCodeId)));
        } catch (RuntimeException cleanupEx) {
            log.warn("Failed to remove older verification codes: userId={}", userId, cleanupEx);
        }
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

    private Optional<User> findByIdentifier(String identifier) {
        return userRepository.findByUsername(identifier)
                .or(() -> userRepository.findByEmail(identifier))
                .or(() -> userRepository.findByPhone(identifier));
    }

    private boolean isValidPhone(String phone) {
        if (!PHONE_PATTERN.matcher(phone).matches()) {
            return false;
        }
        long digits = phone.chars().filter(Character::isDigit).count();
        return digits >= 7 && digits <= 15;
    }

    private String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}
