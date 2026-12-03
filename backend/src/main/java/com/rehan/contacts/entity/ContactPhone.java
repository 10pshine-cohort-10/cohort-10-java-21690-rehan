package com.rehan.contacts.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "contact_phones")
public class ContactPhone {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "contact_id", nullable = false)
    private Contact contact;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private PhoneLabel label;

    @Column(nullable = false, length = 30)
    private String phone;

    public Long getId() { return id; }

    public Contact getContact() { return contact; }
    void setContact(Contact contact) { this.contact = contact; }

    public PhoneLabel getLabel() { return label; }
    public void setLabel(PhoneLabel label) { this.label = label; }

    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
}
