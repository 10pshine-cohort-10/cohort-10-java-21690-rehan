package com.rehan.contacts.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ResetApplyRequest(
        @NotBlank(message = "Enter your username, email or phone")
        String identifier,

        @NotBlank(message = "Enter the code")
        @Pattern(regexp = "\\d{5}", message = "The code must be 5 digits")
        String code,

        @Size(min = 8, max = 72, message = "Password must be 8 to 72 characters")
        String newPassword,

        @Size(min = 3, max = 30, message = "Username must be 3 to 30 characters")
        String newUsername,

        @Email(message = "Enter a valid email")
        @Size(max = 255, message = "Email is too long")
        String newEmail
) {
}
