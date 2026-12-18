package com.rehan.contacts.entity;

import jakarta.persistence.*;
import org.springframework.data.domain.Persistable;

@Entity
@Table(name = "user_identifiers")
public class UserIdentifier implements Persistable<String> {

    @Id
    @Column(name = "identifier_value", nullable = false, length = 255)
    private String value;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Transient
    private boolean isNew = true;

    protected UserIdentifier() {
    }

    public UserIdentifier(String value, User user) {
        this.value = value;
        this.user = user;
        this.isNew = true;
    }

    @PostLoad
    @PostPersist
    void markNotNew() {
        this.isNew = false;
    }

    @Override
    public String getId() {
        return value;
    }

    @Override
    public boolean isNew() {
        return isNew;
    }

    public String getValue() {
        return value;
    }

    public User getUser() {
        return user;
    }
}
