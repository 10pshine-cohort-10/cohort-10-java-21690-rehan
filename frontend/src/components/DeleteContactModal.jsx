import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Modal from "./Modal";
import { deleteContact } from "../services/contactService";
import { removeToken } from "../utils/token";

function contactDisplayName(contact) {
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

function DeleteContactModal({ contact, onClose, onDeleted }) {
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const mountedRef = useRef(true);
  const deletingRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleClose = () => {
    if (!deleting) onClose();
  };

  const handleConfirm = async () => {
    if (deleting || deletingRef.current) return;
    setError("");
    deletingRef.current = true;
    setDeleting(true);
    try {
      await deleteContact(contact.id);
      if (!mountedRef.current) return;
      onDeleted(contact.id);
    } catch (err) {
      if (!mountedRef.current) return;
      const status = err.response?.status;
      if (status === 401 || status === 403) {
        removeToken();
        navigate("/login");
        return;
      }
      setError(err.response?.data?.message || "Could not delete contact");
    } finally {
      deletingRef.current = false;
      if (mountedRef.current) {
        setDeleting(false);
      }
    }
  };

  const name = contactDisplayName(contact);
  const meta = [contact.title, contact.company].filter(Boolean).join(" · ");

  return (
    <Modal
      title="Delete contact"
      subtitle="This will permanently remove the contact and all its emails and phone numbers."
      onClose={handleClose}
      dismissible={!deleting}
    >
      <div className="contact-delete-box">
        <div className="contact-delete-name">{name}</div>
        {meta && <div className="contact-delete-meta">{meta}</div>}
        <p className="contact-delete-warn">This action cannot be undone.</p>
      </div>

      {error && <p className="error" role="alert">{error}</p>}

      <div className="contact-modal-footer">
        <button
          type="button"
          className="contact-capsule-btn contact-capsule-btn-secondary"
          onClick={handleClose}
          disabled={deleting}
        >
          Cancel
        </button>
        <button
          type="button"
          className="contact-capsule-btn contact-capsule-btn-danger"
          onClick={handleConfirm}
          disabled={deleting}
        >
          {deleting ? (
            <>
              <span className="spinner" /> Deleting...
            </>
          ) : (
            "Delete"
          )}
        </button>
      </div>
    </Modal>
  );
}

export default DeleteContactModal;
