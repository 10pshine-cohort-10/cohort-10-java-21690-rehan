import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthLayout from "../components/AuthLayout";
import ResetModal from "../components/ResetModal";
import TextField from "../components/TextField";
import { login } from "../services/authService";
import { saveToken } from "../utils/token";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ identifier: "", password: "" });
  const [error, setError] = useState("");
  const [needsVerify, setNeedsVerify] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [notice, setNotice] = useState(
    location.state?.verified ? "Account verified. You can log in now." : ""
  );

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setNeedsVerify(false);

    if (!form.identifier.trim() || !form.password) {
      setError("Enter your username, email or phone and your password");
      return;
    }

    setLoading(true);
    try {
      const res = await login({ identifier: form.identifier.trim(), password: form.password });
      if (!saveToken(res.data.token)) {
        setError("Could not save your login. Check your browser storage settings");
        return;
      }
      navigate("/home");
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong");
      if (err.response?.status === 403) {
        setNeedsVerify(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetDone = () => {
    setShowReset(false);
    setError("");
    setNotice("Your details were updated. Log in with them.");
  };

  return (
    <AuthLayout>
      <h1 className="auth-title">Sign in</h1>
      <p className="auth-subtitle">Access your contact directory and workspace</p>

      {notice && <p className="success">{notice}</p>}

      <form className="auth-form" onSubmit={handleSubmit}>
        <TextField
          icon="user"
          label="Username, email or phone"
          name="identifier"
          placeholder="Enter username, email or phone"
          autoComplete="username"
          value={form.identifier}
          onChange={handleChange}
        />
        <TextField
          icon="lock"
          label="Password"
          type="password"
          name="password"
          placeholder="Enter your password"
          autoComplete="current-password"
          value={form.password}
          onChange={handleChange}
        />
        <div className="form-end">
          <button type="button" className="btn-link" onClick={() => setShowReset(true)}>
            Reset credentials
          </button>
        </div>
        {error && <p className="error">{error}</p>}
        {needsVerify && (
          <p className="hint">
            <Link to="/verify" state={{ identifier: form.identifier.trim() }}>
              Verify now
            </Link>
          </p>
        )}
        <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
          {loading ? (
            <>
              <span className="spinner" /> Signing in...
            </>
          ) : (
            "Sign in"
          )}
        </button>
      </form>

      <p className="auth-alt">
        Don&apos;t have an account? <Link to="/register">Create one</Link>
      </p>

      {showReset && (
        <ResetModal
          onClose={() => setShowReset(false)}
          onDone={handleResetDone}
        />
      )}
    </AuthLayout>
  );
}

export default Login;
