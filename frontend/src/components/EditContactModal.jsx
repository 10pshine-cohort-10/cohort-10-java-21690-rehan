import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Modal from "./Modal";
import TextField from "./TextField";
import { getContact, updateContact } from "../services/contactService";
import { removeToken } from "../utils/token";

const EMAIL_LABELS = ["WORK", "PERSONAL", "OTHER"];
const PHONE_LABELS = ["WORK", "HOME", "PERSONAL", "OTHER"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9][0-9\s\-()]*[0-9]$/;

function isValidPhone(value) {
  if (value.length > 30 || !PHONE_RE.test(value)) return false;
  const digits = value.replace(/\D/g, "").length;
  return digits >= 7 && digits <= 15;
}

function labelText(value) {
  return value.charAt(0) + value.slice(1).toLowerCase();
}

function toInitialForm(contact) {
  if (!contact) {
    return {
      form: { firstName: "", lastName: "", company: "", title: "" },
      emails: [{ label: "WORK", email: "" }],
      phones: [{ label: "WORK", phone: "" }],
    };
  }
  const emails =
    contact.emails && contact.emails.length > 0
      ? contact.emails.map((row) => ({
          label: EMAIL_LABELS.includes(row.label) ? row.label : "OTHER",
          email: row.email || "",
        }))
      : [{ label: "WORK", email: "" }];
  const phones =
    contact.phones && contact.phones.length > 0
      ? contact.phones.map((row) => ({
          label: PHONE_LABELS.includes(row.label) ? row.label : "OTHER",
          phone: row.phone || "",
        }))
      : [{ label: "WORK", phone: "" }];
  return {
    form: {
      firstName: contact.firstName || "",
      lastName: contact.lastName || "",
      company: contact.company || "",
      title: contact.title || "",
    },
    emails,
    phones,
  };
}

function EditContactModal({ contactId, initialContact = null, onClose, onUpdated }) {
  const navigate = useNavigate();
  const hasInitial = Boolean(initialContact && initialContact.id === contactId);
  const seed = toInitialForm(hasInitial ? initialContact : null);

  const [form, setForm] = useState(seed.form);
  const [emails, setEmails] = useState(seed.emails);
  const [phones, setPhones] = useState(seed.phones);
  const [error, setError] = useState("");
  const [savedNotice, setSavedNotice] = useState("");
  const [hasSaved, setHasSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tries, setTries] = useState(0);

  const requestKey = `${contactId}:${tries}`;
  const [fetchState, setFetchState] = useState({ key: "", error: "" });
  const isLoaded = fetchState.key === requestKey;
  const loading = !hasInitial && !isLoaded;
  const loadError = isLoaded ? fetchState.error : "";

  const mountedRef = useRef(true);
  const savingRef = useRef(false);
  const dirtyRef = useRef(false);
  const loadGenRef = useRef(0);
  const noticeTimerRef = useRef(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    let active = true;
    const gen = ++loadGenRef.current;

    getContact(contactId)
      .then((res) => {
        if (!active || !mountedRef.current || loadGenRef.current !== gen) return;
        if (!dirtyRef.current) {
          const next = toInitialForm(res.data);
          setForm(next.form);
          setEmails(next.emails);
          setPhones(next.phones);
        }
        setFetchState({ key: requestKey, error: "" });
      })
      .catch((err) => {
        if (!active || !mountedRef.current || loadGenRef.current !== gen) return;
        const status = err.response?.status;
        if (status === 401 || status === 403) {
          removeToken();
          navigate("/login");
          return;
        }
        setFetchState({
          key: requestKey,
          error: err.response?.data?.message || "Could not load contact details",
        });
      });

    return () => {
      active = false;
    };
  }, [contactId, navigate, requestKey]);

  const handleClose = () => {
    if (!saving) onClose();
  };

  const handleRetryLoad = () => {
    setError("");
    setTries((prev) => prev + 1);
  };

  const clearNotices = () => {
    setError("");
    setSavedNotice("");
  };

  const handleChange = (e) => {
    dirtyRef.current = true;
    clearNotices();
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const updateEmail = (idx, key, value) => {
    dirtyRef.current = true;
    clearNotices();
    setEmails((prev) => prev.map((row, i) => (i === idx ? { ...row, [key]: value } : row)));
  };

  const updatePhone = (idx, key, value) => {
    dirtyRef.current = true;
    clearNotices();
    setPhones((prev) => prev.map((row, i) => (i === idx ? { ...row, [key]: value } : row)));
  };

  const addEmail = () => {
    dirtyRef.current = true;
    clearNotices();
    setEmails((prev) => [...prev, { label: "WORK", email: "" }]);
  };

  const addPhone = () => {
    dirtyRef.current = true;
    clearNotices();
    setPhones((prev) => [...prev, { label: "WORK", phone: "" }]);
  };

  const removeEmail = (idx) => {
    dirtyRef.current = true;
    clearNotices();
    setEmails((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : [{ label: "WORK", email: "" }]));
  };

  const removePhone = (idx) => {
    dirtyRef.current = true;
    clearNotices();
    setPhones((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : [{ label: "WORK", phone: "" }]));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving || savingRef.current) return;
    clearNotices();

    const firstName = form.firstName.trim();
    const lastName = form.lastName.trim();
    const company = form.company.trim();
    const title = form.title.trim();

    const cleanEmails = emails
      .map((row) => ({ label: row.label, email: row.email.trim() }))
      .filter((row) => row.email.length > 0);

    const cleanPhones = phones
      .map((row) => ({ label: row.label, phone: row.phone.trim() }))
      .filter((row) => row.phone.length > 0);

    if (!firstName && !lastName && !company && !title && cleanEmails.length === 0 && cleanPhones.length === 0) {
      setError("Enter at least a name, company, title, email, or phone");
      return;
    }

    for (const row of cleanEmails) {
      if (!EMAIL_RE.test(row.email)) {
        setError("Enter a valid email");
        return;
      }
    }

    for (const row of cleanPhones) {
      if (!isValidPhone(row.phone)) {
        setError("Enter a valid phone number");
        return;
      }
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const res = await updateContact(contactId, {
        firstName: firstName || null,
        lastName: lastName || null,
        company: company || null,
        title: title || null,
        emails: cleanEmails,
        phones: cleanPhones,
      });
      if (!mountedRef.current) return;
      loadGenRef.current += 1;
      const saved = toInitialForm(res.data);
      setForm(saved.form);
      setEmails(saved.emails);
      setPhones(saved.phones);
      setFetchState({ key: requestKey, error: "" });
      dirtyRef.current = false;
      setHasSaved(true);
      setSavedNotice("Changes saved");
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
      noticeTimerRef.current = window.setTimeout(() => {
        noticeTimerRef.current = null;
        if (mountedRef.current) {
          setSavedNotice("");
        }
      }, 2400);
      onUpdated(res.data);
    } catch (err) {
      if (!mountedRef.current) return;
      const status = err.response?.status;
      if (status === 401 || status === 403) {
        removeToken();
        navigate("/login");
        return;
      }
      setError(err.response?.data?.message || "Could not update contact");
    } finally {
      savingRef.current = false;
      if (mountedRef.current) {
        setSaving(false);
      }
    }
  };

  return (
    <Modal
      title="Edit contact"
      subtitle="Update contact details — fill in at least one field."
      onClose={handleClose}
      dismissible={!saving}
    >
      {loading ? (
        <div className="contact-modal-state">
          <span className="spinner" />
          <span>Loading contact...</span>
        </div>
      ) : !hasInitial && loadError ? (
        <div className="contact-modal-state">
          <p className="error" role="alert">{loadError}</p>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleRetryLoad}>
            Try again
          </button>
        </div>
      ) : (
        <form className="contact-create-form" onSubmit={handleSubmit}>
          {loadError && (
            <div className="filter-inline-error" role="alert">
              <span>{loadError}</span>
              <button type="button" className="btn-link" onClick={handleRetryLoad} disabled={saving}>
                Retry
              </button>
            </div>
          )}

          <div className="contact-form-row">
            <TextField
              label="First name"
              name="firstName"
              placeholder="First name"
              maxLength={100}
              value={form.firstName}
              disabled={saving}
              onChange={handleChange}
            />
            <TextField
              label="Last name"
              name="lastName"
              placeholder="Last name"
              maxLength={100}
              value={form.lastName}
              disabled={saving}
              onChange={handleChange}
            />
          </div>

          <div className="contact-form-row">
            <TextField
              label="Company name"
              name="company"
              placeholder="e.g. Acme Corp"
              maxLength={120}
              value={form.company}
              disabled={saving}
              onChange={handleChange}
            />
            <TextField
              label="Title"
              name="title"
              placeholder="e.g. Product Manager"
              maxLength={150}
              value={form.title}
              disabled={saving}
              onChange={handleChange}
            />
          </div>

          <div className="contact-repeat-section">
            <div className="contact-repeat-head">
              <span className="field-label">Emails</span>
              <button
                type="button"
                className="btn-link contact-add-link"
                disabled={saving}
                onClick={addEmail}
              >
                + Add email
              </button>
            </div>
            {emails.map((row, idx) => (
              <div key={idx} className="contact-repeat-row">
                <select
                  className="contact-label-select"
                  aria-label="Email label"
                  value={row.label}
                  disabled={saving}
                  onChange={(e) => updateEmail(idx, "label", e.target.value)}
                >
                  {EMAIL_LABELS.map((opt) => (
                    <option key={opt} value={opt}>
                      {labelText(opt)}
                    </option>
                  ))}
                </select>
                <input
                  type="email"
                  className="contact-repeat-input"
                  aria-label={`Email address ${idx + 1}`}
                  placeholder="name@company.com"
                  maxLength={255}
                  value={row.email}
                  disabled={saving}
                  onChange={(e) => updateEmail(idx, "email", e.target.value)}
                />
                <button
                  type="button"
                  className="contact-remove-btn"
                  disabled={saving}
                  onClick={() => removeEmail(idx)}
                  aria-label="Remove email"
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          <div className="contact-repeat-section">
            <div className="contact-repeat-head">
              <span className="field-label">Phones</span>
              <button
                type="button"
                className="btn-link contact-add-link"
                disabled={saving}
                onClick={addPhone}
              >
                + Add phone
              </button>
            </div>
            {phones.map((row, idx) => (
              <div key={idx} className="contact-repeat-row">
                <select
                  className="contact-label-select"
                  aria-label="Phone label"
                  value={row.label}
                  disabled={saving}
                  onChange={(e) => updatePhone(idx, "label", e.target.value)}
                >
                  {PHONE_LABELS.map((opt) => (
                    <option key={opt} value={opt}>
                      {labelText(opt)}
                    </option>
                  ))}
                </select>
                <input
                  type="tel"
                  inputMode="tel"
                  className="contact-repeat-input"
                  aria-label={`Phone number ${idx + 1}`}
                  placeholder="+1 415 555 0100"
                  maxLength={30}
                  value={row.phone}
                  disabled={saving}
                  onChange={(e) => updatePhone(idx, "phone", e.target.value)}
                />
                <button
                  type="button"
                  className="contact-remove-btn"
                  disabled={saving}
                  onClick={() => removePhone(idx)}
                  aria-label="Remove phone"
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          {savedNotice && <p className="success" role="status">{savedNotice}</p>}
          {error && <p className="error" role="alert">{error}</p>}

          <div className="contact-modal-footer">
            <button
              type="button"
              className="contact-capsule-btn contact-capsule-btn-secondary"
              onClick={handleClose}
              disabled={saving}
            >
              {hasSaved ? "Close" : "Cancel"}
            </button>
            <button
              type="submit"
              className="contact-capsule-btn contact-capsule-btn-primary"
              disabled={saving}
            >
              {saving ? (
                <>
                  <span className="spinner" /> Saving...
                </>
              ) : (
                "Save changes"
              )}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export default EditContactModal;
