package com.rehan.contacts.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.BatchSize;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

@Entity
@Table(name = "contacts")
public class Contact {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(length = 100)
    private String firstName;

    @Column(length = 100)
    private String lastName;

    @Column(length = 120)
    private String company;

    @Column(length = 150)
    private String title;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    @OneToMany(mappedBy = "contact", cascade = CascadeType.ALL, orphanRemoval = true)
    @BatchSize(size = 25)
    @OrderBy("id ASC")
    private List<ContactEmail> emails = new ArrayList<>();

    @OneToMany(mappedBy = "contact", cascade = CascadeType.ALL, orphanRemoval = true)
    @BatchSize(size = 25)
    @OrderBy("id ASC")
    private List<ContactPhone> phones = new ArrayList<>();

    @PrePersist
    void onCreate() {
        createdAt = LocalDateTime.now();
        updatedAt = createdAt;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }

    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }

    public String getFirstName() { return firstName; }
    public void setFirstName(String firstName) { this.firstName = firstName; }

    public String getLastName() { return lastName; }
    public void setLastName(String lastName) { this.lastName = lastName; }

    public String getCompany() { return company; }
    public void setCompany(String company) { this.company = company; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }

    public List<ContactEmail> getEmails() { return Collections.unmodifiableList(emails); }

    public void setEmails(List<ContactEmail> emails) {
        List<ContactEmail> incoming = emails != null ? new ArrayList<>(emails) : List.of();
        for (ContactEmail existing : new ArrayList<>(this.emails)) {
            removeEmail(existing);
        }
        for (ContactEmail email : incoming) {
            addEmail(email);
        }
    }

    public void addEmail(ContactEmail email) {
        if (email == null) {
            return;
        }
        Contact previousOwner = email.getContact();
        if (previousOwner != null && previousOwner != this) {
            throw new IllegalStateException("ContactEmail already belongs to another contact");
        }
        if (!emails.contains(email)) {
            emails.add(email);
        }
        if (email.getContact() != this) {
            email.setContact(this);
        }
    }

    public void removeEmail(ContactEmail email) {
        if (email == null) {
            return;
        }
        emails.remove(email);
        if (email.getContact() == this) {
            email.setContact(null);
        }
    }

    public List<ContactPhone> getPhones() { return Collections.unmodifiableList(phones); }

    public void setPhones(List<ContactPhone> phones) {
        List<ContactPhone> incoming = phones != null ? new ArrayList<>(phones) : List.of();
        for (ContactPhone existing : new ArrayList<>(this.phones)) {
            removePhone(existing);
        }
        for (ContactPhone phone : incoming) {
            addPhone(phone);
        }
    }

    public void addPhone(ContactPhone phone) {
        if (phone == null) {
            return;
        }
        Contact previousOwner = phone.getContact();
        if (previousOwner != null && previousOwner != this) {
            throw new IllegalStateException("ContactPhone already belongs to another contact");
        }
        if (!phones.contains(phone)) {
            phones.add(phone);
        }
        if (phone.getContact() != this) {
            phone.setContact(this);
        }
    }

    public void removePhone(ContactPhone phone) {
        if (phone == null) {
            return;
        }
        phones.remove(phone);
        if (phone.getContact() == this) {
            phone.setContact(null);
        }
    }
}
