package com.rehan.contacts.service;

import com.rehan.contacts.entity.User;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

@Service
@ConditionalOnProperty(name = "app.reset.delivery.mode", havingValue = "dev-noop")
public class NoOpResetCodeDeliveryService implements ResetCodeDeliveryService {

    private static final Logger log = LoggerFactory.getLogger(NoOpResetCodeDeliveryService.class);

    @Override
    public void sendResetCode(User user, String code) {
        log.debug("Development no-op reset code delivery invoked for user id {}.", user.getId());
    }
}
