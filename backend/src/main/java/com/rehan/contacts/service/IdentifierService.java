package com.rehan.contacts.service;

import com.rehan.contacts.entity.User;
import com.rehan.contacts.entity.UserIdentifier;
import com.rehan.contacts.repository.UserIdentifierRepository;
import com.rehan.contacts.repository.UserRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

@Service
public class IdentifierService {

    private final UserRepository userRepository;
    private final UserIdentifierRepository userIdentifierRepository;
    private final TransactionTemplate transactionTemplate;

    public IdentifierService(UserRepository userRepository,
                             UserIdentifierRepository userIdentifierRepository,
                             PlatformTransactionManager transactionManager) {
        this.userRepository = userRepository;
        this.userIdentifierRepository = userIdentifierRepository;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
        this.transactionTemplate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    public void runLocked(Runnable action) {
        if (TransactionSynchronizationManager.isActualTransactionActive()) {
            throw new IllegalStateException("runLocked must not be called within an active transaction");
        }
        transactionTemplate.executeWithoutResult(status -> action.run());
    }

    public boolean isTaken(String value) {
        return userIdentifierRepository.existsById(value)
                || userRepository.existsByUsername(value)
                || userRepository.existsByEmail(value)
                || userRepository.existsByPhone(value);
    }

    public void reserve(User user, String value, String conflictMessage) {
        if (value == null) {
            return;
        }
        if (isTakenByOther(user.getId(), value)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, conflictMessage);
        }
        Optional<UserIdentifier> existing = userIdentifierRepository.findById(value);
        if (existing.isPresent()) {
            if (existing.get().getUser().getId().equals(user.getId())) {
                return;
            }
            throw new ResponseStatusException(HttpStatus.CONFLICT, conflictMessage);
        }
        try {
            userIdentifierRepository.saveAndFlush(new UserIdentifier(value, user));
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, conflictMessage, ex);
        }
    }

    public void replace(User user, String oldValue, String newValue, String conflictMessage) {
        if (newValue == null || newValue.equals(oldValue)) {
            return;
        }
        if (isTakenByOther(user.getId(), newValue)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, conflictMessage);
        }
        Optional<UserIdentifier> existingTarget = userIdentifierRepository.findById(newValue);
        if (existingTarget.isPresent() && !existingTarget.get().getUser().getId().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, conflictMessage);
        }
        if (oldValue != null) {
            int occurrences = (oldValue.equals(user.getUsername()) ? 1 : 0)
                    + (oldValue.equals(user.getEmail()) ? 1 : 0)
                    + (oldValue.equals(user.getPhone()) ? 1 : 0);
            if (occurrences <= 1) {
                userIdentifierRepository.findById(oldValue).ifPresent(existing -> {
                    userIdentifierRepository.delete(existing);
                    userIdentifierRepository.flush();
                });
            }
        }
        Optional<UserIdentifier> reserved = userIdentifierRepository.findById(newValue);
        if (reserved.isPresent()) {
            if (reserved.get().getUser().getId().equals(user.getId())) {
                return;
            }
            throw new ResponseStatusException(HttpStatus.CONFLICT, conflictMessage);
        }
        try {
            userIdentifierRepository.saveAndFlush(new UserIdentifier(newValue, user));
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, conflictMessage, ex);
        }
    }

    public void release(User user, String value) {
        if (value == null) {
            return;
        }
        int occurrences = (value.equals(user.getUsername()) ? 1 : 0)
                + (value.equals(user.getEmail()) ? 1 : 0)
                + (value.equals(user.getPhone()) ? 1 : 0);
        if (occurrences <= 1) {
            userIdentifierRepository.findById(value)
                    .filter(existing -> existing.getUser().getId().equals(user.getId()))
                    .ifPresent(existing -> {
                        userIdentifierRepository.delete(existing);
                        userIdentifierRepository.flush();
                    });
        }
    }

    public void releaseAll(User user) {
        userIdentifierRepository.deleteByUser(user);
        userIdentifierRepository.flush();
    }

    public Optional<User> findByIdentifier(String identifier) {
        return userRepository.findByUsername(identifier)
                .or(() -> userRepository.findByEmail(identifier))
                .or(() -> userRepository.findByPhone(identifier));
    }

    private boolean isTakenByOther(Long ownerId, String value) {
        Optional<User> existing = findByIdentifier(value);
        return existing.isPresent() && !existing.get().getId().equals(ownerId);
    }
}
