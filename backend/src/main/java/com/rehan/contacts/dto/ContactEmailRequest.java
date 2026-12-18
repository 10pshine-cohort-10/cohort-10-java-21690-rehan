package com.rehan.contacts.dto;

import com.rehan.contacts.entity.EmailLabel;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ContactEmailRequest(
        EmailLabel label,

        @NotBlank(message = "Email is required")
        @Email(message = "Enter a valid email")
        @Size(max = 255, message = "Email is too long")
        String email
) {
}
