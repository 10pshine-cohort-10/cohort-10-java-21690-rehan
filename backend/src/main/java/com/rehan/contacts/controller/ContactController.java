package com.rehan.contacts.controller;

import com.rehan.contacts.dto.ContactResponse;
import com.rehan.contacts.dto.CreateContactRequest;
import com.rehan.contacts.dto.PageResponse;
import com.rehan.contacts.service.ContactService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/contacts")
public class ContactController {

    private final ContactService contactService;

    public ContactController(ContactService contactService) {
        this.contactService = contactService;
    }

    @GetMapping
    public PageResponse<ContactResponse> list(
            Authentication authentication,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String firstName,
            @RequestParam(required = false) String lastName,
            @RequestParam(required = false) String contact,
            @RequestParam(required = false) String company,
            @RequestParam(required = false) String companyQuery,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateTo,
            @RequestParam(defaultValue = "company-asc") String sort) {
        return contactService.list(
                Long.valueOf(authentication.getName()),
                page,
                size,
                firstName,
                lastName,
                contact,
                company,
                companyQuery,
                dateFrom,
                dateTo,
                sort
        );
    }

    @GetMapping("/companies")
    public List<String> companies(Authentication authentication) {
        return contactService.listCompanies(Long.valueOf(authentication.getName()));
    }

    @GetMapping("/{id}")
    public ContactResponse getOne(Authentication authentication, @PathVariable Long id) {
        return contactService.getOne(Long.valueOf(authentication.getName()), id);
    }

    @PostMapping
    public ResponseEntity<ContactResponse> create(Authentication authentication,
                                                  @Valid @RequestBody CreateContactRequest req) {
        ContactResponse created = contactService.create(Long.valueOf(authentication.getName()), req);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }
}
