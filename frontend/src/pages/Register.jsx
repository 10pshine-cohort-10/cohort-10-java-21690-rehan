import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthLayout from "../components/AuthLayout";
import TextField from "../components/TextField";
import { register } from "../services/authService";

const PHONE_RE = /^\+?[0-9][0-9\s\-()]{5,18}[0-9]$/;

function isValidPhone(value) {
  if (!PHONE_RE.test(value)) return false;
  const digits = value.replace(/\D/g, "").length;
  return digits >= 7 && digits <= 15;
}

function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    username: "",
    email: "",
    phone: "",
    password: "",
    firstName: "",
    lastName: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const username = form.username.trim();
    const email = form.email.trim();
    const phone = form.phone.trim();

    if (username.length < 3 || username.length > 30) {
      setError("Username must be 3 to 30 characters");
      return;
    }
    if (!email) {
      setError("Email is required");
      return;
    }
    if (phone && !isValidPhone(phone)) {
      setError("Enter a valid phone number");
      return;
    }
    if (form.password.length < 8 || form.password.length > 72) {
      setError("Password must be 8 to 72 characters");
      return;
    }

    setLoading(true);
    try {
      await register({ ...form, username, email, phone });
      navigate("/verify", { state: { identifier: username, sentAt: Date.now() } });
    } catch (err) {
      const data = err.response?.data;
      setError(data?.message || data?.detail || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <h1 className="auth-title">Create account</h1>
      <p className="auth-subtitle">Start organizing your contacts in one workspace</p>

      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="row">
          <TextField
            label="First name"
            name="firstName"
            placeholder="First name"
            value={form.firstName}
            onChange={handleChange}
          />
          <TextField
            label="Last name"
            name="lastName"
            placeholder="Last name"
            value={form.lastName}
            onChange={handleChange}
          />
        </div>
        <TextField
          icon="user"
          label="Username"
          name="username"
          placeholder="Choose a username"
          autoComplete="username"
          value={form.username}
          onChange={handleChange}
          required
        />
        <TextField
          icon="mail"
          label="Email"
          type="email"
          name="email"
          placeholder="name@company.com"
          value={form.email}
          onChange={handleChange}
          required
        />
        <TextField
          icon="phone"
          label="Phone (optional)"
          type="tel"
          inputMode="tel"
          name="phone"
          placeholder="+1 415 555 0100"
          value={form.phone}
          onChange={handleChange}
        />
        <TextField
          icon="lock"
          label="Password"
          type="password"
          name="password"
          placeholder="Minimum 8 characters"
          autoComplete="new-password"
          value={form.password}
          onChange={handleChange}
          required
        />
        {error && <p className="error">{error}</p>}
        <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
          {loading ? (
            <>
              <span className="spinner" /> Creating account...
            </>
          ) : (
            "Create account"
          )}
        </button>
      </form>

      <p className="auth-alt">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </AuthLayout>
  );
}

export default Register;
