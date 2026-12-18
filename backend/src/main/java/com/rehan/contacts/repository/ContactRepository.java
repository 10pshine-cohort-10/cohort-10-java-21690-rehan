package com.rehan.contacts.repository;

import com.rehan.contacts.entity.Contact;
import com.rehan.contacts.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ContactRepository extends JpaRepository<Contact, Long>, JpaSpecificationExecutor<Contact> {

    Page<Contact> findByUser(User user, Pageable pageable);

    Optional<Contact> findByIdAndUser(Long id, User user);

    @Query("select distinct c.company from Contact c where c.user = :user and c.company is not null and c.company <> '' order by c.company asc")
    List<String> findDistinctCompaniesByUser(@Param("user") User user);
}
