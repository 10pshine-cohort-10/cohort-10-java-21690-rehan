package com.rehan.contacts.service;

import com.rehan.contacts.entity.User;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

@Service
public class NoOpResetCodeDeliveryService implements ResetCodeDeliveryService {

    private static final Logger log = LoggerFactory.getLogger(NoOpResetCodeDeliveryService.class);

    @Override
    public void sendResetCode(User user, String code) {
        log.debug("Reset code delivery requested for user id {}; configure a dedicated mail/SMS provider to transmit codes.", user.getId());
    }
}
