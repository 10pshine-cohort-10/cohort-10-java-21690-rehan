import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import Modal from "./Modal";
import TextField from "./TextField";
import { applyReset, requestReset, verifyReset } from "../services/authService";

const RESEND_SECONDS = 60;
const MAX_PASSWORD_BYTES = 72;

function utf8ByteLength(value) {
  return new TextEncoder().encode(value).length;
}

function ResetModal({ onClose, onDone }) {
  const [step, setStep] = useState(1);
  const [identifier, setIdentifier] = useState("");
  const [committedIdentifier, setCommittedIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [verifiedCode, setVerifiedCode] = useState("");
  const verifyAttemptRef = useRef(0);
  const resendAttemptRef = useRef(0);
  const mountedRef = useRef(true);
  const stepBodyRef = useRef(null);
  const prevStepRef = useRef(step);
  const [selected, setSelected] = useState({
    username: false,
    password: true,
    email: false,
  });
  const [fields, setFields] = useState({
    newUsername: "",
    newPassword: "",
    confirmPassword: "",
    newEmail: "",
  });
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  useEffect(() => {
    if (prevStepRef.current === step) return;
    prevStepRef.current = step;
    const container = stepBodyRef.current;
    if (!container) return;
    const target = container.querySelector(
      'input:not([disabled]), button:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
    );
    (target || container).focus();
  }, [step]);

  const toggleOption = (key) => {
    setError("");
    setSelected((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleFieldChange = (e) => {
    setFields((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleRequestCode = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");

    const trimmed = identifier.trim();
    if (!trimmed) {
      setError("Enter your username, email or phone");
      return;
    }

    setLoading(true);
    try {
      await requestReset({ identifier: trimmed });
      setCommittedIdentifier(trimmed);
      setIdentifier(trimmed);
      setInfo("A 5-digit reset code has been sent.");
      setWait(RESEND_SECONDS);
      setStep(2);
    } catch (err) {
      const data = err.response?.data;
      if (err.response?.status === 429 && data?.secondsLeft) {
        setCommittedIdentifier(trimmed);
        setIdentifier(trimmed);
        setWait(data.secondsLeft);
        setInfo(`A code was already sent. You can request another in ${data.secondsLeft}s.`);
        setStep(2);
      } else {
        setError(data?.message || "Could not request a reset code");
      }
    } finally {
      setLoading(false);
    }
  };

  const busy = loading || resending;

  const handleClose = () => {
    if (!busy) onClose();
  };

  const handleResend = async () => {
    setError("");
    setInfo("");

    const resendId = ++resendAttemptRef.current;
    setResending(true);
    try {
      await requestReset({ identifier: committedIdentifier });
      if (!mountedRef.current || resendAttemptRef.current !== resendId) return;
      setInfo("A new 5-digit reset code has been sent.");
      setWait(RESEND_SECONDS);
    } catch (err) {
      if (!mountedRef.current || resendAttemptRef.current !== resendId) return;
      const data = err.response?.data;
      if (err.response?.status === 429 && data?.secondsLeft) {
        setWait(data.secondsLeft);
      } else {
        setError(data?.message || "Could not resend code");
      }
    } finally {
      if (mountedRef.current && resendAttemptRef.current === resendId) {
        setResending(false);
      }
    }
  };

  const handleVerifyCode = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");

    if (!/^\d{5}$/.test(code)) {
      setError("The code must be 5 digits");
      return;
    }

    const submittedCode = code;
    const attemptId = ++verifyAttemptRef.current;
    setLoading(true);
    try {
      await verifyReset({ identifier: committedIdentifier, code: submittedCode });
      if (verifyAttemptRef.current !== attemptId) return;
      setVerifiedCode(submittedCode);
      setStep(3);
    } catch (err) {
      if (verifyAttemptRef.current !== attemptId) return;
      setError(err.response?.data?.message || "Invalid or expired reset code");
    } finally {
      if (verifyAttemptRef.current === attemptId) {
        setLoading(false);
      }
    }
  };

  const handleApplyReset = async (e) => {
    e.preventDefault();
    setError("");

    if (!selected.username && !selected.password && !selected.email) {
      setError("Select at least one credential to update");
      return;
    }

    const payload = {
      identifier: committedIdentifier,
      code: verifiedCode,
    };

    if (selected.username) {
      const u = fields.newUsername.trim();
      if (u.length < 3 || u.length > 30) {
        setError("Username must be 3 to 30 characters");
        return;
      }
      payload.newUsername = u;
    }

    if (selected.password) {
      if (fields.newPassword.length < 8) {
        setError("Password must be at least 8 characters");
        return;
      }
      if (utf8ByteLength(fields.newPassword) > MAX_PASSWORD_BYTES) {
        setError("Password is too long (maximum 72 UTF-8 bytes)");
        return;
      }
      if (fields.newPassword !== fields.confirmPassword) {
        setError("The new passwords do not match");
        return;
      }
      payload.newPassword = fields.newPassword;
    }

    if (selected.email) {
      const em = fields.newEmail.trim();
      if (!em || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
        setError("Enter a valid email");
        return;
      }
      payload.newEmail = em;
    }

    setLoading(true);
    try {
      await applyReset(payload);
      if (!mountedRef.current) return;
      onDone();
    } catch (err) {
      if (!mountedRef.current) return;
      setError(err.response?.data?.message || "Could not update your credentials");
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  };

  const subtitles = {
    1: "Enter your username, email or phone to receive a 5-digit verification code.",
    2: "Enter the 5-digit code to verify your identity before updating credentials.",
    3: "Choose which credentials you want to update below.",
  };

  return (
    <Modal
      title="Reset credentials"
      subtitle={subtitles[step]}
      onClose={handleClose}
      dismissible={!busy}
    >
      <div className="steps" aria-hidden="true">
        <div className={`step ${step >= 1 ? "done" : ""}`} />
        <div className={`step ${step >= 2 ? "done" : ""}`} />
        <div className={`step ${step >= 3 ? "done" : ""}`} />
      </div>

      <div ref={stepBodyRef} tabIndex={-1}>
      {step === 1 && (
        <form onSubmit={handleRequestCode}>
          <TextField
            icon="user"
            label="Username, email or phone"
            name="identifier"
            placeholder="Enter username, email or phone"
            value={identifier}
            disabled={loading}
            onChange={(e) => setIdentifier(e.target.value)}
          />
          {error && <p className="error">{error}</p>}
          <div className="step-actions">
            <button type="button" className="btn btn-secondary" onClick={handleClose} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? (
                <>
                  <span className="spinner" /> Sending...
                </>
              ) : (
                "Send code"
              )}
            </button>
          </div>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={handleVerifyCode}>
          {info && <p className="success">{info}</p>}
          <TextField
            label="5-digit verification code"
            name="code"
            className="code"
            placeholder="00000"
            maxLength={5}
            inputMode="numeric"
            value={code}
            disabled={loading}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          />
          {error && <p className="error">{error}</p>}
          <div className="step-actions">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy}
              onClick={() => {
                verifyAttemptRef.current += 1;
                resendAttemptRef.current += 1;
                setLoading(false);
                setResending(false);
                setCommittedIdentifier("");
                setCode("");
                setVerifiedCode("");
                setError("");
                setInfo("");
                setStep(1);
              }}
            >
              Back
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading || resending}>
              {loading ? (
                <>
                  <span className="spinner" /> Verifying...
                </>
              ) : (
                "Verify code"
              )}
            </button>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-block"
            onClick={handleResend}
            disabled={loading || resending || wait > 0}
          >
            {wait > 0 ? `Resend code in ${wait}s` : resending ? "Resending..." : "Resend code"}
          </button>
        </form>
      )}

      {step === 3 && (
        <form onSubmit={handleApplyReset}>
          <div className="reset-options">
            <div className={`reset-option ${selected.username ? "selected" : ""}`}>
              <button
                type="button"
                className="reset-option-head"
                onClick={() => toggleOption("username")}
                aria-pressed={selected.username}
              >
                <span className="reset-option-left">
                  <span className="reset-option-icon">
                    <Icon name="user" />
                  </span>
                  <span>
                    <span className="reset-option-title">Change username</span>
                    <span className="reset-option-desc">3 to 30 characters</span>
                  </span>
                </span>
                <span className="reset-option-check" aria-hidden="true">
                  <Icon name="check" />
                </span>
              </button>
              {selected.username && (
                <div className="reset-option-body">
                  <TextField
                    icon="user"
                    label="New username"
                    name="newUsername"
                    placeholder="Enter new username"
                    autoComplete="username"
                    value={fields.newUsername}
                    onChange={handleFieldChange}
                  />
                </div>
              )}
            </div>

            <div className={`reset-option ${selected.password ? "selected" : ""}`}>
              <button
                type="button"
                className="reset-option-head"
                onClick={() => toggleOption("password")}
                aria-pressed={selected.password}
              >
                <span className="reset-option-left">
                  <span className="reset-option-icon">
                    <Icon name="lock" />
                  </span>
                  <span>
                    <span className="reset-option-title">Change password</span>
                    <span className="reset-option-desc">At least 8 characters, up to 72 UTF-8 bytes</span>
                  </span>
                </span>
                <span className="reset-option-check" aria-hidden="true">
                  <Icon name="check" />
                </span>
              </button>
              {selected.password && (
                <div className="reset-option-body">
                  <TextField
                    icon="lock"
                    label="New password"
                    type="password"
                    name="newPassword"
                    placeholder="Minimum 8 characters"
                    autoComplete="new-password"
                    value={fields.newPassword}
                    onChange={handleFieldChange}
                  />
                  <TextField
                    icon="lock"
                    label="Confirm new password"
                    type="password"
                    name="confirmPassword"
                    placeholder="Re-enter new password"
                    autoComplete="new-password"
                    value={fields.confirmPassword}
                    onChange={handleFieldChange}
                  />
                </div>
              )}
            </div>

            <div className={`reset-option ${selected.email ? "selected" : ""}`}>
              <button
                type="button"
                className="reset-option-head"
                onClick={() => toggleOption("email")}
                aria-pressed={selected.email}
              >
                <span className="reset-option-left">
                  <span className="reset-option-icon">
                    <Icon name="mail" />
                  </span>
                  <span>
                    <span className="reset-option-title">Change email</span>
                    <span className="reset-option-desc">Update your account email</span>
                  </span>
                </span>
                <span className="reset-option-check" aria-hidden="true">
                  <Icon name="check" />
                </span>
              </button>
              {selected.email && (
                <div className="reset-option-body">
                  <TextField
                    icon="mail"
                    label="New email"
                    type="email"
                    name="newEmail"
                    placeholder="name@company.com"
                    autoComplete="email"
                    value={fields.newEmail}
                    onChange={handleFieldChange}
                  />
                </div>
              )}
            </div>
          </div>

          {error && <p className="error">{error}</p>}
          <div className="step-actions">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={loading}
              onClick={() => {
                setVerifiedCode("");
                setError("");
                setStep(2);
              }}
            >
              Back
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? (
                <>
                  <span className="spinner" /> Saving...
                </>
              ) : (
                "Save changes"
              )}
            </button>
          </div>
        </form>
      )}
      </div>
    </Modal>
  );
}

export default ResetModal;
