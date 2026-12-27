import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Icon from "./Icon";
import Modal from "./Modal";
import { getContact } from "../services/contactService";
import { removeToken } from "../utils/token";

function formatLabel(label) {
  if (!label) return "Other";
  return label.charAt(0) + label.slice(1).toLowerCase();
}

function formatDate(iso) {
  if (!iso) return "";
  return String(iso).slice(0, 10);
}

function resolveDisplayName(contact) {
  const full = [contact.firstName, contact.lastName].filter(Boolean).join(" ");
  return (
    full ||
    contact.company ||
    contact.title ||
    contact.emails?.[0]?.email ||
    contact.phones?.[0]?.phone ||
    "Unnamed contact"
  );
}

function resolveInitials(contact) {
  const first = contact.firstName?.trim()[0] || "";
  const last = contact.lastName?.trim()[0] || "";
  if (first || last) return (first + last).toUpperCase();
  const fallback = resolveDisplayName(contact).replace(/[^a-zA-Z0-9]/g, "");
  return fallback.slice(0, 2).toUpperCase() || "?";
}

async function copyToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      void 0;
    }
  }
  let area = null;
  try {
    area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    if (area?.parentNode) {
      area.parentNode.removeChild(area);
    }
  }
}

function ContactDetailsModal({ contactId, initialContact = null, onClose, onEdit, onDelete }) {
  const navigate = useNavigate();
  const headingId = useId();
  const hasInitial = Boolean(initialContact && initialContact.id === contactId);
  const [tries, setTries] = useState(0);
  const requestKey = `${contactId}:${tries}`;
  const [fetchState, setFetchState] = useState({ key: "", contact: null, error: "" });
  const [copyToast, setCopyToast] = useState({ key: "", message: "" });
  const copyTimerRef = useRef(null);
  const mountedRef = useRef(true);

  const isCurrent = fetchState.key === requestKey;
  const contact = isCurrent && fetchState.contact ? fetchState.contact : hasInitial ? initialContact : null;
  const loading = !contact && !isCurrent;
  const error = isCurrent ? fetchState.error : "";

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    let active = true;

    getContact(contactId)
      .then((res) => {
        if (!active || !mountedRef.current) return;
        setFetchState({ key: requestKey, contact: res.data, error: "" });
      })
      .catch((err) => {
        if (!active || !mountedRef.current) return;
        const status = err.response?.status;
        if (status === 401 || status === 403) {
          removeToken();
          navigate("/login");
          return;
        }
        setFetchState({
          key: requestKey,
          contact: null,
          error: err.response?.data?.message || "Could not load contact details",
        });
      });

    return () => {
      active = false;
    };
  }, [contactId, navigate, requestKey]);

  const handleRetry = () => {
    setTries((prev) => prev + 1);
  };

  const handleCopy = async (key, text, label) => {
    if (!text) return;
    const ok = await copyToClipboard(text);
    if (!mountedRef.current) return;
    setCopyToast({
      key: ok ? key : "",
      message: ok ? `Copied ${label}` : `Could not copy ${label}`,
    });
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      copyTimerRef.current = null;
      if (mountedRef.current) {
        setCopyToast({ key: "", message: "" });
      }
    }, 1600);
  };

  const fullName = contact ? resolveDisplayName(contact) : "Contact details";
  const emails = contact?.emails || [];
  const phones = contact?.phones || [];
  const addedDate = contact?.createdAt ? formatDate(contact.createdAt) : "";

  return (
    <Modal
      className="contact-details-modal"
      labelledBy={headingId}
      onClose={onClose}
    >
      {loading ? (
        <div className="contact-modal-state">
          <h3 id={headingId} className="contact-showcase-fallback-title">Contact details</h3>
          <span className="spinner" />
          <span>Loading contact...</span>
        </div>
      ) : !contact && error ? (
        <div className="contact-modal-state">
          <h3 id={headingId} className="contact-showcase-fallback-title">Contact details</h3>
          <p className="error" role="alert">{error}</p>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleRetry}>
            Try again
          </button>
        </div>
      ) : (
        <>
          <div className="contact-showcase-head">
            <div className="contact-showcase-avatar" aria-hidden="true">
              {resolveInitials(contact)}
            </div>
            <div className="contact-showcase-ident">
              <h3 id={headingId} className="contact-showcase-name">
                <button
                  type="button"
                  className={`contact-showcase-name-btn ${copyToast.key === "name" ? "copied" : ""}`.trim()}
                  onClick={() => handleCopy("name", fullName, "name")}
                  aria-label={`Copy name ${fullName}`}
                  title="Click to copy name"
                >
                  <span className="contact-showcase-name-text">{fullName}</span>
                  <span className="contact-showcase-copy-icon" aria-hidden="true">
                    <Icon name={copyToast.key === "name" ? "check" : "copy"} />
                  </span>
                </button>
              </h3>
              {(contact.title || contact.company || addedDate) && (
                <div className="contact-showcase-meta">
                  {contact.title && <span className="contact-showcase-role">{contact.title}</span>}
                  {contact.company && (
                    <button
                      type="button"
                      className={`contact-showcase-chip ${copyToast.key === "company" ? "copied" : ""}`.trim()}
                      onClick={() => handleCopy("company", contact.company, "company")}
                      aria-label={`Copy company ${contact.company}`}
                      title="Click to copy company"
                    >
                      <span>{contact.company}</span>
                    </button>
                  )}
                  {addedDate && (
                    <span className="contact-showcase-date mono">Added {addedDate}</span>
                  )}
                </div>
              )}
            </div>
          </div>

          {error && (
            <div className="filter-inline-error" role="alert">
              <span>{error}</span>
              <button type="button" className="btn-link" onClick={handleRetry}>
                Retry
              </button>
            </div>
          )}

          <div className="contact-showcase-sections">
            <div className="contact-showcase-group">
              <h4 className="contact-showcase-label">Emails</h4>
              {emails.length > 0 ? (
                <ul className="contact-showcase-list">
                  {emails.map((item, idx) => {
                    const key = `email-${idx}`;
                    const isCopied = copyToast.key === key;
                    return (
                      <li key={`${item.label}-${item.email}-${idx}`}>
                        <button
                          type="button"
                          className={`contact-showcase-row ${isCopied ? "copied" : ""}`.trim()}
                          onClick={() => handleCopy(key, item.email, "email")}
                          aria-label={`Copy ${formatLabel(item.label)} email ${item.email}`}
                          title="Click to copy email"
                        >
                          <span className="contact-showcase-row-left">
                            <span className="contact-showcase-row-icon" aria-hidden="true">
                              <Icon name="mail" />
                            </span>
                            <span className="pill-badge">{formatLabel(item.label)}</span>
                          </span>
                          <span className="contact-showcase-row-right">
                            <span className="contact-showcase-value mono">{item.email}</span>
                            <span className="contact-showcase-copy-icon" aria-hidden="true">
                              <Icon name={isCopied ? "check" : "copy"} />
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="contact-showcase-empty">No emails saved</p>
              )}
            </div>

            <div className="contact-showcase-group">
              <h4 className="contact-showcase-label">Phones</h4>
              {phones.length > 0 ? (
                <ul className="contact-showcase-list">
                  {phones.map((item, idx) => {
                    const key = `phone-${idx}`;
                    const isCopied = copyToast.key === key;
                    return (
                      <li key={`${item.label}-${item.phone}-${idx}`}>
                        <button
                          type="button"
                          className={`contact-showcase-row ${isCopied ? "copied" : ""}`.trim()}
                          onClick={() => handleCopy(key, item.phone, "phone")}
                          aria-label={`Copy ${formatLabel(item.label)} phone ${item.phone}`}
                          title="Click to copy phone"
                        >
                          <span className="contact-showcase-row-left">
                            <span className="contact-showcase-row-icon" aria-hidden="true">
                              <Icon name="phone" />
                            </span>
                            <span className="pill-badge">{formatLabel(item.label)}</span>
                          </span>
                          <span className="contact-showcase-row-right">
                            <span className="contact-showcase-value mono">{item.phone}</span>
                            <span className="contact-showcase-copy-icon" aria-hidden="true">
                              <Icon name={isCopied ? "check" : "copy"} />
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="contact-showcase-empty">No phone numbers saved</p>
              )}
            </div>
          </div>

          <div className="contact-copy-toast-slot" role="status" aria-live="polite">
            {copyToast.message && (
              <span className="contact-copy-toast">
                <Icon name={copyToast.key ? "check" : "copy"} />
                <span>{copyToast.message}</span>
              </span>
            )}
          </div>
        </>
      )}

      {(onEdit || onDelete) && contact && (
        <div className="contact-modal-footer">
          {onEdit && (
            <button
              type="button"
              className="contact-capsule-btn contact-capsule-btn-primary"
              onClick={() => onEdit(contact)}
            >
              <Icon name="edit" />
              <span>Edit</span>
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              className="contact-capsule-btn contact-capsule-btn-danger"
              onClick={() => onDelete(contact)}
            >
              <Icon name="trash" />
              <span>Delete</span>
            </button>
          )}
        </div>
      )}
    </Modal>
  );
}

export default ContactDetailsModal;
