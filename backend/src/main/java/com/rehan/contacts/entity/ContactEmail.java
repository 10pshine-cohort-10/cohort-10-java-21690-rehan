package com.rehan.contacts.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "contact_emails")
public class ContactEmail {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "contact_id", nullable = false)
    private Contact contact;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private EmailLabel label;

    @Column(nullable = false, length = 255)
    private String email;

    public Long getId() { return id; }

    public Contact getContact() { return contact; }
    void setContact(Contact contact) { this.contact = contact; }

    public EmailLabel getLabel() { return label; }
    public void setLabel(EmailLabel label) { this.label = label; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
}
