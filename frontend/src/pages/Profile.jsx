import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import ChangePasswordModal from "../components/ChangePasswordModal";
import ChangeUsernameModal from "../components/ChangeUsernameModal";
import Detail from "../components/Detail";
import Icon from "../components/Icon";
import { getMe } from "../services/authService";
import { getFullName, getInitials } from "../utils/initials";
import { removeToken } from "../utils/token";

function Profile() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [modal, setModal] = useState(null);
  const [reloads, setReloads] = useState(0);

  useEffect(() => {
    let active = true;

    getMe()
      .then((res) => {
        if (active) {
          setUser(res.data);
          setError("");
        }
      })
      .catch((err) => {
        if (!active) return;
        const status = err.response?.status;
        if (status === 401 || status === 403) {
          removeToken();
          navigate("/login");
        } else {
          setError("Could not load your details");
        }
      });

    return () => {
      active = false;
    };
  }, [navigate, reloads]);

  const handleRetry = () => {
    setError("");
    setReloads(reloads + 1);
  };

  const openModal = (name) => {
    setMessage("");
    setModal(name);
  };

  const handleUsernameChanged = (newUsername) => {
    setModal(null);
    setUser((prev) => (prev ? { ...prev, username: newUsername } : prev));
    setMessage("Username updated");
    setReloads((prev) => prev + 1);
  };

  const handlePasswordChanged = () => {
    setModal(null);
    setMessage("Password updated");
  };

  if (error && !user) {
    return (
      <AppLayout>
        <div className="state-card">
          <p className="error">{error}</p>
          <button className="btn btn-primary" onClick={handleRetry}>
            Try again
          </button>
        </div>
      </AppLayout>
    );
  }

  if (!user) {
    return (
      <AppLayout>
        <div className="state-card">
          <span className="spinner" />
          <span>Loading your profile...</span>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout user={user}>
      <section className="hero">
        <div className="hero-main">
          <div className="avatar avatar-lg">{getInitials(user)}</div>
          <div>
            <span className="hero-eyebrow">Profile</span>
            <h2>{getFullName(user) || user.username}</h2>
            <p className="mono">@{user.username}</p>
          </div>
        </div>
        {user.id != null && <span className="pill-badge">USER #{user.id}</span>}
      </section>

      {error && (
        <div className="user-load-alert" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleRetry}>
            Try again
          </button>
        </div>
      )}

      {message && <p className="success">{message}</p>}

      <section className="surface-card">
        <div className="surface-card-head">
          <div>
            <h3>Account details</h3>
            <p className="surface-card-sub">Personal identifiers stored for this account</p>
          </div>
          <span className="pill-badge">VERIFIED</span>
        </div>
        <div className="detail-grid">
          <Detail icon="user" label="Username" value={user.username} mono />
          <Detail icon="mail" label="Email" value={user.email || "—"} mono />
          <Detail icon="phone" label="Phone" value={user.phone || "—"} mono />
        </div>
      </section>

      <section className="surface-card">
        <div className="surface-card-head">
          <div>
            <h3>Security</h3>
            <p className="surface-card-sub">Update your login handle or rotate your password</p>
          </div>
          <span className="pill-badge">CREDENTIALS</span>
        </div>
        <div className="actions">
          <button className="btn btn-primary" onClick={() => openModal("username")}>
            <Icon name="edit" />
            <span>Change username</span>
          </button>
          <button className="btn btn-secondary" onClick={() => openModal("password")}>
            <Icon name="key" />
            <span>Change password</span>
          </button>
        </div>
      </section>

      {modal === "username" && (
        <ChangeUsernameModal
          currentUsername={user.username}
          onClose={() => setModal(null)}
          onChanged={handleUsernameChanged}
        />
      )}
      {modal === "password" && (
        <ChangePasswordModal
          onClose={() => setModal(null)}
          onChanged={handlePasswordChanged}
        />
      )}
    </AppLayout>
  );
}

export default Profile;
