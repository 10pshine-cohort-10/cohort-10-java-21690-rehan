package com.rehan.contacts.dto;

import java.time.LocalDateTime;
import java.util.List;

public record ContactResponse(
        Long id,
        String firstName,
        String lastName,
        String company,
        String title,
        LocalDateTime createdAt,
        List<ContactEmailResponse> emails,
        List<ContactPhoneResponse> phones
) {
}
