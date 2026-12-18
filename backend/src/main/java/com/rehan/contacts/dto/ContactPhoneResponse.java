package com.rehan.contacts.dto;

import com.rehan.contacts.entity.PhoneLabel;

public record ContactPhoneResponse(
        PhoneLabel label,
        String phone
) {
}
