package com.rehan.contacts.config;

import com.rehan.contacts.service.ResetCodeDeliveryService;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class ResetDeliveryConfig {

    @Bean
    @ConditionalOnMissingBean(ResetCodeDeliveryService.class)
    public ResetCodeDeliveryService unconfiguredResetCodeDeliveryService() {
        return (user, code) -> {
            throw new IllegalStateException("Reset code delivery provider is not configured");
        };
    }
}
