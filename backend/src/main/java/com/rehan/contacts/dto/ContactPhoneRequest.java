package com.rehan.contacts.dto;

import com.rehan.contacts.entity.PhoneLabel;
import com.rehan.contacts.validation.ValidPhone;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ContactPhoneRequest(
        PhoneLabel label,

        @NotBlank(message = "Phone number is required")
        @Size(max = 30, message = "Phone number is too long")
        @ValidPhone(message = "Enter a valid phone number")
        String phone
) {
}
