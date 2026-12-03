package com.rehan.contacts.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;

import java.util.List;

public record CreateContactRequest(
        @Size(max = 100, message = "First name is too long")
        String firstName,

        @Size(max = 100, message = "Last name is too long")
        String lastName,

        @Size(max = 120, message = "Company name is too long")
        String company,

        @Size(max = 150, message = "Title is too long")
        String title,

        @Valid
        List<ContactEmailRequest> emails,

        @Valid
        List<ContactPhoneRequest> phones
) {
}
