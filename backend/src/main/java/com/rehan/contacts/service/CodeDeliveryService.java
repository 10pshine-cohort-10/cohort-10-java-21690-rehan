package com.rehan.contacts.service;

import com.rehan.contacts.entity.User;

public interface CodeDeliveryService {

    void sendVerificationCode(User user, String code);

    void sendResetCode(User user, String code);
}
