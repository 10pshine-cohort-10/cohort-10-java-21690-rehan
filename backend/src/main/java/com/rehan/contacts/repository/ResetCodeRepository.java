package com.rehan.contacts.repository;

import com.rehan.contacts.entity.ResetCode;
import com.rehan.contacts.entity.User;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import java.util.Optional;

public interface ResetCodeRepository extends JpaRepository<ResetCode, Long> {

    Optional<ResetCode> findTopByUserOrderByIdDesc(User user);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<ResetCode> findFirstByUserOrderByIdDesc(User user);

    void deleteByUserAndIdLessThan(User user, Long id);
}
