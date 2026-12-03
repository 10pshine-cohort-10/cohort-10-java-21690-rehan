package com.rehan.contacts.service;

import com.rehan.contacts.entity.User;

public interface ResetCodeDeliveryService {

    void sendResetCode(User user, String code);
}
