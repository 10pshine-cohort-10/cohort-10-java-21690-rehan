package com.rehan.contacts.service;

import com.rehan.contacts.dto.ContactEmailRequest;
import com.rehan.contacts.dto.ContactEmailResponse;
import com.rehan.contacts.dto.ContactPhoneRequest;
import com.rehan.contacts.dto.ContactPhoneResponse;
import com.rehan.contacts.dto.ContactResponse;
import com.rehan.contacts.dto.CreateContactRequest;
import com.rehan.contacts.dto.PageResponse;
import com.rehan.contacts.dto.UpdateContactRequest;
import com.rehan.contacts.entity.Contact;
import com.rehan.contacts.entity.ContactEmail;
import com.rehan.contacts.entity.ContactPhone;
import com.rehan.contacts.entity.EmailLabel;
import com.rehan.contacts.entity.PhoneLabel;
import com.rehan.contacts.entity.User;
import com.rehan.contacts.repository.ContactRepository;
import com.rehan.contacts.repository.UserRepository;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Service
public class ContactService {

    private static final Logger log = LoggerFactory.getLogger(ContactService.class);
    private static final int MIN_SIZE = 1;
    private static final int MAX_SIZE = 50;
    private static final char LIKE_ESCAPE = '\\';

    private final ContactRepository contactRepository;
    private final UserRepository userRepository;

    public ContactService(ContactRepository contactRepository, UserRepository userRepository) {
        this.contactRepository = contactRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public PageResponse<ContactResponse> list(Long userId,
                                              int page,
                                              int size,
                                              String firstName,
                                              String lastName,
                                              String contactQuery,
                                              String company,
                                              String companyQuery,
                                              LocalDate dateFrom,
                                              LocalDate dateTo,
                                              String sortKey) {
        User user = findUser(userId);
        int safePage = Math.max(0, page);
        int safeSize = Math.min(MAX_SIZE, Math.max(MIN_SIZE, size));

        Specification<Contact> spec = buildSpec(
                user, firstName, lastName, contactQuery, company, companyQuery, dateFrom, dateTo
        );
        Pageable pageable = PageRequest.of(safePage, safeSize, resolveSort(sortKey));

        Page<Contact> result = contactRepository.findAll(spec, pageable);
        List<ContactResponse> items = result.getContent().stream()
                .map(this::toResponse)
                .toList();

        return new PageResponse<>(
                items,
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages()
        );
    }

    @Transactional(readOnly = true)
    public List<String> listCompanies(Long userId) {
        User user = findUser(userId);
        return contactRepository.findDistinctCompaniesByUser(user);
    }

    @Transactional(readOnly = true)
    public ContactResponse getOne(Long userId, Long id) {
        Contact contact = findOwnedContact(userId, id);
        return toResponse(contact);
    }

    @Transactional
    public ContactResponse create(Long userId, CreateContactRequest req) {
        User user = findUser(userId);
        Contact contact = new Contact();
        contact.setUser(user);
        applyDetails(
                contact,
                req.firstName(),
                req.lastName(),
                req.company(),
                req.title(),
                req.emails(),
                req.phones()
        );
        Contact saved = contactRepository.saveAndFlush(contact);
        Long contactId = saved.getId();
        logAfterCommit(() -> log.info("Contact created: contactId={}, userId={}", contactId, userId));
        return toResponse(saved);
    }

    @Transactional
    public ContactResponse update(Long userId, Long id, UpdateContactRequest req) {
        Contact contact = findOwnedContact(userId, id);
        applyDetails(
                contact,
                req.firstName(),
                req.lastName(),
                req.company(),
                req.title(),
                req.emails(),
                req.phones()
        );
        Contact saved = contactRepository.saveAndFlush(contact);
        Long contactId = saved.getId();
        logAfterCommit(() -> log.info("Contact updated: contactId={}, userId={}", contactId, userId));
        return toResponse(saved);
    }

    @Transactional
    public void delete(Long userId, Long id) {
        Contact contact = findOwnedContact(userId, id);
        contactRepository.delete(contact);
        contactRepository.flush();
        logAfterCommit(() -> log.info("Contact deleted: contactId={}, userId={}", id, userId));
    }

    private void logAfterCommit(Runnable action) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    action.run();
                }
            });
        } else {
            action.run();
        }
    }

    private Contact findOwnedContact(Long userId, Long id) {
        if (id == null || id <= 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Contact not found");
        }
        User user = findUser(userId);
        return contactRepository.findByIdAndUser(id, user)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Contact not found"));
    }

    private void applyDetails(Contact contact,
                              String rawFirstName,
                              String rawLastName,
                              String rawCompany,
                              String rawTitle,
                              List<ContactEmailRequest> rawEmails,
                              List<ContactPhoneRequest> rawPhones) {
        String firstName = blankToNull(rawFirstName);
        String lastName = blankToNull(rawLastName);
        String company = blankToNull(rawCompany);
        String title = blankToNull(rawTitle);
        List<ContactEmailRequest> emailReqs = rawEmails != null ? rawEmails : List.of();
        List<ContactPhoneRequest> phoneReqs = rawPhones != null ? rawPhones : List.of();

        if (firstName == null && lastName == null && company == null && title == null
                && emailReqs.isEmpty() && phoneReqs.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Enter at least a name, company, title, email, or phone"
            );
        }

        List<ContactEmail> nextEmails = new ArrayList<>(emailReqs.size());
        for (ContactEmailRequest item : emailReqs) {
            if (item == null || item.email() == null || item.email().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email is required");
            }
            ContactEmail ce = new ContactEmail();
            ce.setLabel(item.label() != null ? item.label() : EmailLabel.OTHER);
            ce.setEmail(item.email().trim());
            nextEmails.add(ce);
        }

        List<ContactPhone> nextPhones = new ArrayList<>(phoneReqs.size());
        for (ContactPhoneRequest item : phoneReqs) {
            if (item == null || item.phone() == null || item.phone().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Phone number is required");
            }
            String phone = item.phone().trim();
            long digits = phone.chars().filter(Character::isDigit).count();
            if (digits < 7 || digits > 15) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a valid phone number");
            }
            ContactPhone cp = new ContactPhone();
            cp.setLabel(item.label() != null ? item.label() : PhoneLabel.OTHER);
            cp.setPhone(phone);
            nextPhones.add(cp);
        }

        contact.setFirstName(firstName);
        contact.setLastName(lastName);
        contact.setCompany(company);
        contact.setTitle(title);
        contact.setEmails(nextEmails);
        contact.setPhones(nextPhones);
    }

    private Specification<Contact> buildSpec(User user,
                                             String firstName,
                                             String lastName,
                                             String contactQuery,
                                             String company,
                                             String companyQuery,
                                             LocalDate dateFrom,
                                             LocalDate dateTo) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("user"), user));

            String fn = blankToNull(firstName);
            if (fn != null) {
                predicates.add(cb.like(cb.lower(root.get("firstName")), toLikePattern(fn), LIKE_ESCAPE));
            }

            String ln = blankToNull(lastName);
            if (ln != null) {
                predicates.add(cb.like(cb.lower(root.get("lastName")), toLikePattern(ln), LIKE_ESCAPE));
            }

            String comp = blankToNull(company);
            if (comp != null) {
                predicates.add(cb.equal(cb.lower(root.get("company")), comp.toLowerCase(Locale.ROOT)));
            }

            String compQ = blankToNull(companyQuery);
            if (compQ != null) {
                predicates.add(cb.like(cb.lower(root.get("company")), toLikePattern(compQ), LIKE_ESCAPE));
            }

            String cq = blankToNull(contactQuery);
            if (cq != null) {
                String pattern = toLikePattern(cq);

                Subquery<Long> emailSub = query.subquery(Long.class);
                Root<ContactEmail> emailRoot = emailSub.from(ContactEmail.class);
                emailSub.select(emailRoot.get("id")).where(
                        cb.equal(emailRoot.get("contact"), root),
                        cb.like(cb.lower(emailRoot.get("email")), pattern, LIKE_ESCAPE)
                );

                Subquery<Long> phoneSub = query.subquery(Long.class);
                Root<ContactPhone> phoneRoot = phoneSub.from(ContactPhone.class);
                phoneSub.select(phoneRoot.get("id")).where(
                        cb.equal(phoneRoot.get("contact"), root),
                        cb.like(cb.lower(phoneRoot.get("phone")), pattern, LIKE_ESCAPE)
                );

                predicates.add(cb.or(cb.exists(emailSub), cb.exists(phoneSub)));
            }

            if (dateFrom != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("createdAt"), dateFrom.atStartOfDay()));
            }

            if (dateTo != null) {
                predicates.add(cb.lessThan(root.get("createdAt"), dateTo.plusDays(1).atStartOfDay()));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    private Sort resolveSort(String sortKey) {
        Sort primary = switch (sortKey == null ? "" : sortKey) {
            case "company-desc" -> Sort.by("company").descending().and(Sort.by("firstName").ascending());
            case "first-asc" -> Sort.by("firstName").ascending().and(Sort.by("lastName").ascending());
            case "last-asc" -> Sort.by("lastName").ascending().and(Sort.by("firstName").ascending());
            case "date-desc" -> Sort.by("createdAt").descending();
            case "date-asc" -> Sort.by("createdAt").ascending();
            default -> Sort.by("company").ascending().and(Sort.by("firstName").ascending());
        };
        return primary.and(Sort.by("id").ascending());
    }

    private User findUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }

    private String toLikePattern(String value) {
        String escaped = value.toLowerCase(Locale.ROOT)
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_")
                .replace("[", "\\[");
        return "%" + escaped + "%";
    }

    private String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }

    private ContactResponse toResponse(Contact contact) {
        List<ContactEmailResponse> emails = contact.getEmails().stream()
                .map(e -> new ContactEmailResponse(e.getLabel(), e.getEmail()))
                .toList();

        List<ContactPhoneResponse> phones = contact.getPhones().stream()
                .map(p -> new ContactPhoneResponse(p.getLabel(), p.getPhone()))
                .toList();

        return new ContactResponse(
                contact.getId(),
                contact.getFirstName(),
                contact.getLastName(),
                contact.getCompany(),
                contact.getTitle(),
                contact.getCreatedAt(),
                emails,
                phones
        );
    }
}
