import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Modal from "./Modal";
import TextField from "./TextField";
import { changeUsername } from "../services/userService";
import { removeToken, saveToken } from "../utils/token";

function ChangeUsernameModal({ currentUsername, onClose, onChanged }) {
  const navigate = useNavigate();
  const [username, setUsername] = useState(currentUsername);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);

  const handleClose = () => {
    if (loading) return;
    if (storageFailed) {
      navigate("/login");
      return;
    }
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (storageFailed) {
      navigate("/login");
      return;
    }
    setError("");

    const newName = username.trim();
    if (newName.length < 3 || newName.length > 30) {
      setError("Username must be 3 to 30 characters");
      return;
    }
    if (newName === currentUsername) {
      setError("This is already your username");
      return;
    }

    setLoading(true);
    try {
      const res = await changeUsername({ username: newName });
      if (!saveToken(res.data.token)) {
        removeToken();
        setStorageFailed(true);
        setError(
          "Your username was updated, but your browser could not save the new session. Please sign in again."
        );
        return;
      }
      onChanged(newName);
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title="Change username"
      subtitle="Choose a unique username between 3 and 30 characters."
      onClose={handleClose}
      dismissible={!loading}
    >
      <form onSubmit={handleSubmit}>
        <TextField
          icon="user"
          label="New username"
          name="username"
          placeholder="Enter new username"
          autoComplete="username"
          value={username}
          disabled={loading || storageFailed}
          onChange={(e) => setUsername(e.target.value)}
        />
        {error && <p className="error">{error}</p>}
        <div className="modal-actions">
          {storageFailed ? (
            <button type="submit" className="btn btn-primary">
              Sign in again
            </button>
          ) : (
            <>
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
            </>
          )}
        </div>
      </form>
    </Modal>
  );
}

export default ChangeUsernameModal;
