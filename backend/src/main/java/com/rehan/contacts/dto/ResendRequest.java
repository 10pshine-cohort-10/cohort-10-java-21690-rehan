package com.rehan.contacts.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ResendRequest(
        @NotBlank(message = "Enter your username, email or phone")
        String identifier,

        @Email(message = "Enter a valid email")
        @Size(max = 255, message = "Email is too long")
        String email,

        String password
) {
}