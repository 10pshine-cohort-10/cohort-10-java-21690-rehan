package com.rehan.contacts.dto;

import com.rehan.contacts.entity.EmailLabel;

public record ContactEmailResponse(
        EmailLabel label,
        String email
) {
}
