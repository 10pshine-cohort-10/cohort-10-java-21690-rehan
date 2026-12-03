package com.rehan.contacts.validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

import java.util.regex.Pattern;

public class ValidPhoneValidator implements ConstraintValidator<ValidPhone, String> {

    private static final Pattern PERMITTED_FORMAT = Pattern.compile("^\\+?[0-9][0-9\\s\\-()]*[0-9]$");
    private static final Pattern DIGITS_RANGE = Pattern.compile("^[0-9]{7,15}$");

    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {
        if (value == null || value.isBlank()) {
            return true;
        }
        String trimmed = value.trim();
        if (!PERMITTED_FORMAT.matcher(trimmed).matches()) {
            return false;
        }
        String digitsOnly = trimmed.replaceFirst("^\\+", "").replaceAll("[\\s\\-()]", "");
        return DIGITS_RANGE.matcher(digitsOnly).matches();
    }
}
