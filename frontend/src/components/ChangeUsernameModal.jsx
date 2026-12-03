import { useState } from "react";
import Modal from "./Modal";
import TextField from "./TextField";
import { changeUsername } from "../services/userService";
import { saveToken } from "../utils/token";

function ChangeUsernameModal({ currentUsername, onClose, onChanged }) {
  const [username, setUsername] = useState(currentUsername);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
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
        setError("Could not save your login. Check your browser storage settings");
        return;
      }
      onChanged();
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
      onClose={onClose}
    >
      <form onSubmit={handleSubmit}>
        <TextField
          icon="user"
          label="New username"
          name="username"
          placeholder="Enter new username"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        {error && <p className="error">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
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

export default ChangeUsernameModal;
