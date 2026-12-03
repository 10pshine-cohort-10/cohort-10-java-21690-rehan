package com.rehan.contacts.service;

import com.rehan.contacts.dto.AuthResponse;
import com.rehan.contacts.dto.ChangePasswordRequest;
import com.rehan.contacts.dto.UserResponse;
import com.rehan.contacts.entity.User;
import com.rehan.contacts.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;

@Service
public class UserService {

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

    public UserResponse getByUsername(String username) {
        User user = findUser(username);

        return new UserResponse(
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                user.getPhone(),
                user.getFirstName(),
                user.getLastName()
        );
    }

    public AuthResponse changeUsername(String currentUsername, String requestedUsername) {
        String newUsername = requestedUsername.trim();
        if (newUsername.length() < 3 || newUsername.length() > 30) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Username must be 3 to 30 characters");
        }

        identifierService.runLocked(() -> {
            User user = findUser(currentUsername);

            if (newUsername.equals(user.getUsername())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This is already your username");
            }
            if (identifierService.isTaken(newUsername)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Username already taken");
            }

            user.setUsername(newUsername);
            userRepository.save(user);
        });

        return new AuthResponse(jwtService.generateToken(newUsername));
    }

    @Transactional
    public void changePassword(String username, ChangePasswordRequest req) {
        if (req.newPassword().getBytes(StandardCharsets.UTF_8).length > MAX_PASSWORD_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password is too long, use a shorter one");
        }

        User user = findUser(username);

        if (!passwordEncoder.matches(req.currentPassword(), user.getPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Current password is wrong");
        }
        if (passwordEncoder.matches(req.newPassword(), user.getPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The new password must be different");
        }

        user.setPassword(passwordEncoder.encode(req.newPassword()));
        userRepository.save(user);
    }

    private User findUser(String username) {
        return userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }
}
