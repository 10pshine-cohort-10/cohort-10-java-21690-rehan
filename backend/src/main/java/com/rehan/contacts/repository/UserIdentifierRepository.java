package com.rehan.contacts.repository;

import com.rehan.contacts.entity.UserIdentifier;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserIdentifierRepository extends JpaRepository<UserIdentifier, String> {
}
