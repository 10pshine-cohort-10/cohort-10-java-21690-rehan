import { useEffect, useRef, useState } from "react";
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

function ContactDetailsModal({ contactId, onClose }) {
  const navigate = useNavigate();
  const [tries, setTries] = useState(0);
  const requestKey = `${contactId}:${tries}`;
  const [fetchState, setFetchState] = useState({ key: "", contact: null, error: "" });
  const [copiedState, setCopiedState] = useState({ contactId: null, key: "" });
  const copyTimerRef = useRef(null);

  const isCurrent = fetchState.key === requestKey;
  const loading = !isCurrent;
  const contact = isCurrent ? fetchState.contact : null;
  const error = isCurrent ? fetchState.error : "";
  const copiedKey = copiedState.contactId === contactId ? copiedState.key : "";

  useEffect(() => {
    let active = true;

    getContact(contactId)
      .then((res) => {
        if (active) {
          setFetchState({ key: requestKey, contact: res.data, error: "" });
        }
      })
      .catch((err) => {
        if (!active) return;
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

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleRetry = () => {
    setTries((prev) => prev + 1);
  };

  const handleCopy = async (key, text) => {
    if (!text) return;
    const copied = await copyToClipboard(text);
    if (!copied) return;
    setCopiedState({ contactId, key });
    if (copyTimerRef.current) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedState({ contactId: null, key: "" });
    }, 1600);
  };

  const fullName = contact
    ? [contact.firstName, contact.lastName].filter(Boolean).join(" ")
      || contact.company
      || contact.title
      || contact.emails?.[0]?.email
      || contact.phones?.[0]?.phone
      || "Unnamed contact"
    : "Contact details";

  const subtitle = contact
    ? [contact.title, contact.company, contact.createdAt ? `Added ${formatDate(contact.createdAt)}` : ""]
      .filter(Boolean)
      .join(" · ")
    : undefined;

  const modalTitle = contact ? (
    <button
      type="button"
      className={`contact-copy-title ${copiedKey === "name" ? "copied" : ""}`.trim()}
      onClick={() => handleCopy("name", fullName)}
      title="Click to copy name"
    >
      <span className="contact-copy-title-text">{fullName}</span>
      <span className="contact-copy-pill">
        {copiedKey === "name" ? (
          <>
            <Icon name="check" />
            <span>Copied</span>
          </>
        ) : (
          <Icon name="copy" />
        )}
      </span>
    </button>
  ) : (
    fullName
  );

  return (
    <Modal
      title={modalTitle}
      subtitle={subtitle || undefined}
      onClose={onClose}
      dismissible={false}
    >
      {loading && (
        <div className="contact-modal-state">
          <span className="spinner" />
          <span>Loading contact...</span>
        </div>
      )}

      {!loading && error && (
        <div className="contact-modal-state">
          <p className="error">{error}</p>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleRetry}>
            Try again
          </button>
        </div>
      )}

      {!loading && !error && contact && (
        <div className="contact-detail-sections">
          <div className="contact-detail-group">
            <h4 className="contact-detail-heading">Emails</h4>
            {contact.emails.length > 0 ? (
              <ul className="contact-detail-list">
                {contact.emails.map((item, idx) => {
                  const key = `email-${idx}`;
                  const isCopied = copiedKey === key;
                  return (
                    <li key={`${item.label}-${item.email}-${idx}`}>
                      <button
                        type="button"
                        className={`contact-detail-item contact-detail-copy ${isCopied ? "copied" : ""}`.trim()}
                        onClick={() => handleCopy(key, item.email)}
                        title="Click to copy email"
                      >
                        <span className="pill-badge">{formatLabel(item.label)}</span>
                        <span className="contact-detail-right">
                          <span className="contact-detail-value mono">{item.email}</span>
                          <span className="contact-copy-indicator" aria-hidden="true">
                            {isCopied ? (
                              <>
                                <Icon name="check" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <Icon name="copy" />
                            )}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="contact-detail-empty">No emails saved</p>
            )}
          </div>

          <div className="contact-detail-group">
            <h4 className="contact-detail-heading">Phones</h4>
            {contact.phones.length > 0 ? (
              <ul className="contact-detail-list">
                {contact.phones.map((item, idx) => {
                  const key = `phone-${idx}`;
                  const isCopied = copiedKey === key;
                  return (
                    <li key={`${item.label}-${item.phone}-${idx}`}>
                      <button
                        type="button"
                        className={`contact-detail-item contact-detail-copy ${isCopied ? "copied" : ""}`.trim()}
                        onClick={() => handleCopy(key, item.phone)}
                        title="Click to copy phone"
                      >
                        <span className="pill-badge">{formatLabel(item.label)}</span>
                        <span className="contact-detail-right">
                          <span className="contact-detail-value mono">{item.phone}</span>
                          <span className="contact-copy-indicator" aria-hidden="true">
                            {isCopied ? (
                              <>
                                <Icon name="check" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <Icon name="copy" />
                            )}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="contact-detail-empty">No phone numbers saved</p>
            )}
          </div>
        </div>
      )}

      <div className="modal-actions contact-modal-footer">
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  );
}

export default ContactDetailsModal;
