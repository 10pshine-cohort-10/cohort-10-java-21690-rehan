import { useState } from "react";
import Modal from "./Modal";
import TextField from "./TextField";
import { changePassword } from "../services/userService";

const MAX_PASSWORD_BYTES = 72;

function utf8ByteLength(value) {
  return new TextEncoder().encode(value).length;
}

function ChangePasswordModal({ onClose, onChanged }) {
  const [form, setForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleClose = () => {
    if (!loading) onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.currentPassword) {
      setError("Enter your current password");
      return;
    }
    if (form.newPassword.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    if (utf8ByteLength(form.newPassword) > MAX_PASSWORD_BYTES) {
      setError("Password is too long (maximum 72 UTF-8 bytes)");
      return;
    }
    if (form.newPassword !== form.confirmPassword) {
      setError("The new passwords do not match");
      return;
    }
    if (form.newPassword === form.currentPassword) {
      setError("The new password must be different");
      return;
    }

    setLoading(true);
    try {
      await changePassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      onChanged();
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title="Change password"
      subtitle="Enter your current password and choose a new one (at least 8 characters, up to 72 UTF-8 bytes)."
      onClose={handleClose}
      dismissible={!loading}
    >
      <form onSubmit={handleSubmit}>
        <TextField
          icon="lock"
          label="Current password"
          name="currentPassword"
          type="password"
          placeholder="Current password"
          autoComplete="current-password"
          value={form.currentPassword}
          onChange={handleChange}
        />
        <TextField
          icon="lock"
          label="New password"
          name="newPassword"
          type="password"
          placeholder="New password"
          autoComplete="new-password"
          value={form.newPassword}
          onChange={handleChange}
        />
        <TextField
          icon="lock"
          label="Confirm new password"
          name="confirmPassword"
          type="password"
          placeholder="Confirm new password"
          autoComplete="new-password"
          value={form.confirmPassword}
          onChange={handleChange}
        />
        {error && <p className="error">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={handleClose} disabled={loading}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? (
              <>
                <span className="spinner" /> Saving...
              </>
            ) : (
              "Save"
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default ChangePasswordModal;
