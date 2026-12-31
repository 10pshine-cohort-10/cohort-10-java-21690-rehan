import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthLayout from "../components/AuthLayout";
import TextField from "../components/TextField";
import { resendCode, verify } from "../services/authService";

const RESEND_SECONDS = 60;

function Verify() {
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState(location.state?.identifier || "");
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [needsEmail, setNeedsEmail] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [wait, setWait] = useState(() => {
    const sentAt = location.state?.sentAt;
    if (!sentAt) return 0;
    return Math.max(0, RESEND_SECONDS - Math.floor((Date.now() - sentAt) / 1000));
  });

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");

    if (!identifier.trim()) {
      setError("Enter your username, email or phone");
      return;
    }
    if (!/^\d{5}$/.test(code)) {
      setError("The code must be 5 digits");
      return;
    }

    setLoading(true);
    try {
      await verify({ identifier: identifier.trim(), code });
      navigate("/login", { state: { verified: true } });
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError("");
    setInfo("");

    if (!identifier.trim()) {
      setError("Enter your username, email or phone");
      return;
    }

    if (needsEmail && (!email.trim() || !password)) {
      setError("Enter an email address and your password to receive a verification code");
      return;
    }

    setResending(true);
    try {
      const payload = { identifier: identifier.trim() };
      if (needsEmail) {
        payload.email = email.trim();
        payload.password = password;
      }
      await resendCode(payload);
      setNeedsEmail(false);
      setEmail("");
      setPassword("");
      setInfo("A new code has been sent");
      setWait(RESEND_SECONDS);
    } catch (err) {
      const data = err.response?.data;
      if (err.response?.status === 429 && data?.secondsLeft) {
        setWait(data.secondsLeft);
      } else {
        const message = data?.message || "Something went wrong";
        if (err.response?.status === 400 && message.toLowerCase().includes("email address")) {
          setNeedsEmail(true);
        }
        setError(message);
      }
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout>
      <h1 className="auth-title">Verify account</h1>
      <p className="auth-subtitle">Enter the 5-digit code to finish signing up</p>

      <form className="auth-form" onSubmit={handleSubmit}>
        <TextField
          icon="user"
          label="Username, email or phone"
          name="identifier"
          placeholder="Enter username, email or phone"
          value={identifier}
          onChange={(e) => {
            setIdentifier(e.target.value);
            if (needsEmail) {
              setNeedsEmail(false);
              setEmail("");
              setPassword("");
            }
          }}
        />
        {needsEmail && (
          <>
            <TextField
              icon="mail"
              label="Email"
              type="email"
              name="email"
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <TextField
              icon="lock"
              label="Password"
              type="password"
              name="password"
              placeholder="Enter your password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </>
        )}
        <TextField
          label="Verification code"
          name="code"
          className="code"
          placeholder="00000"
          maxLength={5}
          inputMode="numeric"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
        />
        {error && <p className="error">{error}</p>}
        {info && <p className="success">{info}</p>}
        <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
          {loading ? (
            <>
              <span className="spinner" /> Verifying...
            </>
          ) : (
            "Verify"
          )}
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-block"
          onClick={handleResend}
          disabled={resending || wait > 0}
        >
          {wait > 0 ? `Resend code in ${wait}s` : "Resend code"}
        </button>
      </form>

      <p className="auth-alt">
        Back to <Link to="/login">Sign in</Link> or <Link to="/register">Create one</Link>
      </p>
    </AuthLayout>
  );
}

export default Verify;
