package com.rehan.contacts.config;

import com.rehan.contacts.entity.User;
import com.rehan.contacts.service.CodeDeliveryService;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class CodeDeliveryConfig {

    @Bean
    @ConditionalOnMissingBean(CodeDeliveryService.class)
    public CodeDeliveryService unconfiguredCodeDeliveryService() {
        return new CodeDeliveryService() {
            @Override
            public void sendVerificationCode(User user, String code) {
                throw new IllegalStateException("Email delivery is not configured");
            }

            @Override
            public void sendResetCode(User user, String code) {
                throw new IllegalStateException("Email delivery is not configured");
            }
        };
    }
}
