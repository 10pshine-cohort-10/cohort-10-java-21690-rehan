import { useState } from "react";
import Modal from "./Modal";
import TextField from "./TextField";
import { createContact } from "../services/contactService";

const EMAIL_LABELS = ["WORK", "PERSONAL", "OTHER"];
const PHONE_LABELS = ["WORK", "HOME", "PERSONAL", "OTHER"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9][0-9\s\-()]{5,18}[0-9]$/;

function isValidPhone(value) {
  if (!PHONE_RE.test(value)) return false;
  const digits = value.replace(/\D/g, "").length;
  return digits >= 7 && digits <= 15;
}

function labelText(value) {
  return value.charAt(0) + value.slice(1).toLowerCase();
}

function CreateContactModal({ onClose, onCreated }) {
  const [form, setForm] = useState({ firstName: "", lastName: "", company: "", title: "" });
  const [emails, setEmails] = useState([{ label: "WORK", email: "" }]);
  const [phones, setPhones] = useState([{ label: "WORK", phone: "" }]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleClose = () => {
    if (!loading) onClose();
  };

  const handleChange = (e) => {
    setError("");
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const updateEmail = (idx, key, value) => {
    setError("");
    setEmails((prev) => prev.map((row, i) => (i === idx ? { ...row, [key]: value } : row)));
  };

  const updatePhone = (idx, key, value) => {
    setError("");
    setPhones((prev) => prev.map((row, i) => (i === idx ? { ...row, [key]: value } : row)));
  };

  const addEmail = () => {
    setError("");
    setEmails((prev) => [...prev, { label: "WORK", email: "" }]);
  };

  const addPhone = () => {
    setError("");
    setPhones((prev) => [...prev, { label: "WORK", phone: "" }]);
  };

  const removeEmail = (idx) => {
    setError("");
    setEmails((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : [{ label: "WORK", email: "" }]));
  };

  const removePhone = (idx) => {
    setError("");
    setPhones((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : [{ label: "WORK", phone: "" }]));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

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

    setLoading(true);
    try {
      await createContact({
        firstName: firstName || null,
        lastName: lastName || null,
        company: company || null,
        title: title || null,
        emails: cleanEmails,
        phones: cleanPhones,
      });
      onCreated();
    } catch (err) {
      setError(err.response?.data?.message || "Could not create contact");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title="New contact"
      subtitle="All fields are optional — fill in at least one detail."
      onClose={handleClose}
      dismissible={false}
    >
      <form className="contact-create-form" onSubmit={handleSubmit}>
        <div className="contact-form-row">
          <TextField
            label="First name"
            name="firstName"
            placeholder="First name"
            maxLength={100}
            value={form.firstName}
            disabled={loading}
            onChange={handleChange}
          />
          <TextField
            label="Last name"
            name="lastName"
            placeholder="Last name"
            maxLength={100}
            value={form.lastName}
            disabled={loading}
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
            disabled={loading}
            onChange={handleChange}
          />
          <TextField
            label="Title"
            name="title"
            placeholder="e.g. Product Manager"
            maxLength={150}
            value={form.title}
            disabled={loading}
            onChange={handleChange}
          />
        </div>

        <div className="contact-repeat-section">
          <div className="contact-repeat-head">
            <span className="field-label">Emails</span>
            <button
              type="button"
              className="btn-link contact-add-link"
              disabled={loading}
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
                disabled={loading}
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
                placeholder="name@company.com"
                maxLength={255}
                value={row.email}
                disabled={loading}
                onChange={(e) => updateEmail(idx, "email", e.target.value)}
              />
              <button
                type="button"
                className="contact-remove-btn"
                disabled={loading}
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
              disabled={loading}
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
                disabled={loading}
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
                placeholder="+1 415 555 0100"
                maxLength={30}
                value={row.phone}
                disabled={loading}
                onChange={(e) => updatePhone(idx, "phone", e.target.value)}
              />
              <button
                type="button"
                className="contact-remove-btn"
                disabled={loading}
                onClick={() => removePhone(idx)}
                aria-label="Remove phone"
              >
                ×
              </button>
            </div>
          ))}
        </div>

        {error && <p className="error">{error}</p>}

        <div className="contact-modal-footer">
          <button
            type="button"
            className="contact-capsule-btn contact-capsule-btn-secondary"
            onClick={handleClose}
            disabled={loading}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="contact-capsule-btn contact-capsule-btn-primary"
            disabled={loading}
          >
            {loading ? (
              <>
                <span className="spinner" /> Saving...
              </>
            ) : (
              "Save contact"
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default CreateContactModal;
