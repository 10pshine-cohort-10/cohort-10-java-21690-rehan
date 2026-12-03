package com.rehan.contacts.service;

import com.rehan.contacts.entity.User;
import com.rehan.contacts.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.Optional;
import java.util.concurrent.locks.ReentrantLock;

@Service
public class IdentifierService {

    private final ReentrantLock lock = new ReentrantLock();

    private final UserRepository userRepository;
    private final TransactionTemplate transactionTemplate;

    public IdentifierService(UserRepository userRepository, PlatformTransactionManager transactionManager) {
        this.userRepository = userRepository;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
        this.transactionTemplate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    public void runLocked(Runnable action) {
        if (TransactionSynchronizationManager.isActualTransactionActive()) {
            throw new IllegalStateException("runLocked must not be called within an active transaction");
        }
        lock.lock();
        try {
            transactionTemplate.executeWithoutResult(status -> action.run());
        } finally {
            lock.unlock();
        }
    }

    public boolean isTaken(String value) {
        return userRepository.existsByUsername(value)
                || userRepository.existsByEmail(value)
                || userRepository.existsByPhone(value);
    }

    public Optional<User> findByIdentifier(String identifier) {
        return userRepository.findByUsername(identifier)
                .or(() -> userRepository.findByEmail(identifier))
                .or(() -> userRepository.findByPhone(identifier));
    }
}
