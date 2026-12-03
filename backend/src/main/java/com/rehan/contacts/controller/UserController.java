package com.rehan.contacts.controller;

import com.rehan.contacts.dto.AuthResponse;
import com.rehan.contacts.dto.ChangePasswordRequest;
import com.rehan.contacts.dto.ChangeUsernameRequest;
import com.rehan.contacts.dto.UserResponse;
import com.rehan.contacts.service.UserService;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping("/me")
    public UserResponse me(Authentication authentication) {
        return userService.getById(Long.valueOf(authentication.getName()));
    }

    @PutMapping("/me/username")
    public AuthResponse changeUsername(Authentication authentication,
                                       @Valid @RequestBody ChangeUsernameRequest req) {
        return userService.changeUsername(Long.valueOf(authentication.getName()), req.username());
    }

    @PutMapping("/me/password")
    public Map<String, String> changePassword(Authentication authentication,
                                              @Valid @RequestBody ChangePasswordRequest req) {
        userService.changePassword(Long.valueOf(authentication.getName()), req);
        return Map.of("message", "Password updated");
    }
}
