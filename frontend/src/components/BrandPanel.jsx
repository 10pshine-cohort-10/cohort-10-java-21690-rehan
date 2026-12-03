import { useCallback, useEffect, useRef, useState } from "react";
import Logo from "./Logo";

const CONTACTS = [
  {
    id: "CMS-1042",
    name: "Sarah Ahmed",
    role: "Product Manager",
    company: "Northwind",
    tag: "Product",
    phone: "+92 300 1234567",
    email: "sarah@northwind.io",
    location: "Karachi, PK",
    note: "Prefers morning syncs — key stakeholder for Q4 directory rollout.",
  },
  {
    id: "CMS-2084",
    name: "Daniel Brooks",
    role: "Sales Director",
    company: "Acme Corp",
    tag: "Enterprise",
    phone: "+1 415 555 0132",
    email: "d.brooks@acme.com",
    location: "San Francisco, US",
    note: "Primary account lead — renewal call scheduled for Thursday 10:00 PST.",
  },
  {
    id: "CMS-3119",
    name: "Ayesha Khan",
    role: "Design Lead",
    company: "Studio PK",
    tag: "Design",
    phone: "+92 321 7654321",
    email: "ayesha@studio.pk",
    location: "Lahore, PK",
    note: "Owns brand guidelines and icon library revisions across teams.",
  },
  {
    id: "CMS-4205",
    name: "Marcus Lee",
    role: "Engineering Manager",
    company: "Orbit Dev",
    tag: "Core Eng",
    phone: "+44 20 7946 0958",
    email: "marcus@orbit.dev",
    location: "London, UK",
    note: "API integration point of contact — responds fastest over work email.",
  },
];

const initialsOf = (name) =>
  name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .toUpperCase();

function BrandPanel() {
  const [frontIdx, setFrontIdx] = useState(1);
  const [openNoteIdx, setOpenNoteIdx] = useState(null);
  const [animIdx, setAnimIdx] = useState(null);
  const [copyStatus, setCopyStatus] = useState(null);
  const [ripples, setRipples] = useState([]);

  const cardRefs = useRef([]);
  const recoilLockRef = useRef(false);
  const recoilTimersRef = useRef([]);
  const rippleTimersRef = useRef(new Set());
  const auxTimersRef = useRef(new Set());

  const clearRecoilTimers = useCallback(() => {
    recoilTimersRef.current.forEach((t) => clearTimeout(t));
    recoilTimersRef.current = [];
  }, []);

  const clearAllTimers = useCallback(() => {
    clearRecoilTimers();
    rippleTimersRef.current.forEach((t) => clearTimeout(t));
    rippleTimersRef.current.clear();
    auxTimersRef.current.forEach((t) => clearTimeout(t));
    auxTimersRef.current.clear();
  }, [clearRecoilTimers]);

  const scheduleAuxTimer = useCallback((fn, delay) => {
    const t = setTimeout(() => {
      auxTimersRef.current.delete(t);
      fn();
    }, delay);
    auxTimersRef.current.add(t);
    return t;
  }, []);

  const resetAllCardTransforms = useCallback(() => {
    clearRecoilTimers();
    recoilLockRef.current = false;
    cardRefs.current.forEach((el) => {
      if (el) {
        el.style.transition = "";
        el.style.transform = "";
      }
    });
  }, [clearRecoilTimers]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        resetAllCardTransforms();
        setFrontIdx(null);
        setOpenNoteIdx(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      clearAllTimers();
    };
  }, [resetAllCardTransforms, clearAllTimers]);

  const handleStageClick = () => {
    if (frontIdx !== null) {
      resetAllCardTransforms();
      setFrontIdx(null);
      setOpenNoteIdx(null);
    }
  };

  const handleCardMove = (idx, e) => {
    if (frontIdx !== idx || recoilLockRef.current) return;
    const card = cardRefs.current[idx];
    if (!card) return;

    const rect = card.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    const rx = ((0.5 - y) * 12).toFixed(2);
    const ry = ((x - 0.5) * 14).toFixed(2);

    card.style.transition = "transform 0.08s ease-out";
    card.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg) translateY(-4px)`;
  };

  const handleCardLeave = (idx) => {
    if (frontIdx !== idx || recoilLockRef.current) return;
    const card = cardRefs.current[idx];
    if (!card) return;
    card.style.transition = "";
    card.style.transform = "";
  };

  const handleSlotClick = (idx, e) => {
    e.stopPropagation();

    if (frontIdx !== idx) {
      resetAllCardTransforms();
      setFrontIdx(idx);
      setOpenNoteIdx(null);
      setCopyStatus(null);
      return;
    }

    if (e.target.closest(".fc-name-btn") || e.target.closest(".fc-copy-btn")) {
      return;
    }

    const card = cardRefs.current[idx];
    if (!card) return;

    const rect = card.getBoundingClientRect();
    const offsetX = e.clientX - rect.left;
    const offsetY = e.clientY - rect.top;
    const x = Math.min(1, Math.max(0, offsetX / rect.width));
    const y = Math.min(1, Math.max(0, offsetY / rect.height));

    const rippleId = Date.now() + Math.random();
    setRipples((prev) => [...prev, { id: rippleId, idx, x: offsetX, y: offsetY }]);
    const rippleTimer = setTimeout(() => {
      rippleTimersRef.current.delete(rippleTimer);
      setRipples((prev) => prev.filter((r) => r.id !== rippleId));
    }, 560);
    rippleTimersRef.current.add(rippleTimer);

    const rx = y < 0.5 ? 20 : -15;
    const ry = ((x - 0.5) * 16).toFixed(2);

    clearRecoilTimers();
    recoilLockRef.current = true;
    card.style.transition = "transform 170ms var(--ease-spring)";
    card.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg) translateZ(-22px) scale(0.975)`;

    const springTimer = setTimeout(() => {
      card.style.transition = "transform 520ms var(--ease-bounce)";
      card.style.transform = "rotateX(0deg) rotateY(0deg) translateZ(0px) scale(1)";

      const clearTimer = setTimeout(() => {
        card.style.transition = "";
        card.style.transform = "";
        recoilLockRef.current = false;
      }, 520);
      recoilTimersRef.current.push(clearTimer);
    }, 170);
    recoilTimersRef.current.push(springTimer);
  };

  const handleNameClick = (idx, e) => {
    e.stopPropagation();

    if (frontIdx !== idx) {
      resetAllCardTransforms();
      setFrontIdx(idx);
      setOpenNoteIdx(null);
      return;
    }

    setOpenNoteIdx((prev) => (prev === idx ? null : idx));
    setAnimIdx(null);
    requestAnimationFrame(() => {
      setAnimIdx(idx);
      scheduleAuxTimer(() => setAnimIdx((cur) => (cur === idx ? null : cur)), 650);
    });
  };

  const handleCopy = async (idx, kind, value, e) => {
    e.stopPropagation();
    const key = `${idx}-${kind}`;

    if (!navigator.clipboard?.writeText) {
      setCopyStatus({ key, status: "error" });
      scheduleAuxTimer(() => {
        setCopyStatus((cur) => (cur?.key === key ? null : cur));
      }, 2000);
      return;
    }

    try {
      await navigator.clipboard.writeText(value);
      setCopyStatus({ key, status: "copied" });
      scheduleAuxTimer(() => {
        setCopyStatus((cur) => (cur?.key === key ? null : cur));
      }, 1600);
    } catch {
      setCopyStatus({ key, status: "error" });
      scheduleAuxTimer(() => {
        setCopyStatus((cur) => (cur?.key === key ? null : cur));
      }, 2000);
    }
  };

  const getSlotClass = (idx) => {
    if (frontIdx === null) return `fc-slot fan-${idx}`;
    if (frontIdx === idx) return "fc-slot front";
    const others = CONTACTS.map((_, i) => i).filter((i) => i !== frontIdx);
    const backPos = others.indexOf(idx);
    return `fc-slot back-${backPos}`;
  };

  return (
    <section className="panel" aria-label="Interactive contact pass showcase">
      <div className="panel-header">
        <Logo size={48} withWordmark />
        <span className="panel-pill">
          <span className="panel-pill-dot" aria-hidden="true" />
          {frontIdx === null ? "HOVER TO FAN · CLICK TO PULL" : "CLICK CARD · ESC TO FAN"}
        </span>
      </div>

      <div className="fan3d-stage" onClick={handleStageClick}>
        {CONTACTS.map((contact, idx) => {
          const isFront = frontIdx === idx;
          const isNoteOpen = isFront && openNoteIdx === idx;
          const isAnimating = isFront && animIdx === idx;
          const phoneStatus = copyStatus?.key === `${idx}-phone` ? copyStatus.status : null;
          const emailStatus = copyStatus?.key === `${idx}-email` ? copyStatus.status : null;

          return (
            <div
              key={contact.id}
              className={getSlotClass(idx)}
              onClick={(e) => handleSlotClick(idx, e)}
            >
              <div
                ref={(el) => {
                  cardRefs.current[idx] = el;
                }}
                className="fc-card"
                onMouseMove={(e) => handleCardMove(idx, e)}
                onMouseLeave={() => handleCardLeave(idx)}
              >
                {ripples
                  .filter((r) => r.idx === idx)
                  .map((r) => (
                    <span
                      key={r.id}
                      className="fc-ripple"
                      style={{ left: r.x, top: r.y }}
                    />
                  ))}

                <div className="fc-head">
                  <div className={`fc-avatar ${isAnimating ? "spin-y" : ""}`}>
                    {initialsOf(contact.name)}
                  </div>
                  <div className="fc-ident">
                    <button
                      type="button"
                      className={`fc-name-btn ${isAnimating ? "pop" : ""}`}
                      onClick={(e) => handleNameClick(idx, e)}
                      title={isFront ? "Click to toggle quick note" : "Bring card to front"}
                    >
                      {contact.name}
                    </button>
                    <div className="fc-role">
                      {contact.role} · {contact.company}
                    </div>
                  </div>
                  <span className="fc-tag">{contact.tag}</span>
                </div>

                <div className={`fc-note-wrap ${isNoteOpen ? "open" : ""}`}>
                  <div className="fc-note-inner">
                    <div className="fc-note">
                      <span className="fc-note-label">NOTE</span>
                      <span>{contact.note}</span>
                    </div>
                  </div>
                </div>

                <div className="fc-mini-meta">
                  <div className="fc-mini-row">
                    <span className="fc-mini-k">Direct</span>
                    <span className="fc-mini-v">{contact.phone}</span>
                  </div>
                  <div className="fc-mini-row">
                    <span className="fc-mini-k">Email</span>
                    <span className="fc-mini-v">{contact.email}</span>
                  </div>
                  <div className="fc-mini-row">
                    <span className="fc-mini-k">Record</span>
                    <span className="fc-mini-v">{contact.id}</span>
                  </div>
                </div>

                <div className="fc-grid">
                  <div className="fc-tile">
                    <div className="fc-tile-k">Direct Phone</div>
                    <div className="fc-tile-v mono">{contact.phone}</div>
                  </div>
                  <div className="fc-tile">
                    <div className="fc-tile-k">Work Email</div>
                    <div className="fc-tile-v mono">{contact.email}</div>
                  </div>
                  <div className="fc-tile">
                    <div className="fc-tile-k">Location</div>
                    <div className="fc-tile-v">{contact.location}</div>
                  </div>
                  <div className="fc-tile">
                    <div className="fc-tile-k">Record ID</div>
                    <div className="fc-tile-v mono">{contact.id}</div>
                  </div>
                </div>

                <div className="fc-foot">
                  <span className="fc-hint">TAP TOP · CLICK NAME</span>
                  <div className="fc-actions">
                    <button
                      type="button"
                      className={`fc-copy-btn ${phoneStatus === "copied" ? "copied" : ""} ${phoneStatus === "error" ? "copy-error" : ""}`.trim()}
                      onClick={(e) => handleCopy(idx, "phone", contact.phone, e)}
                    >
                      {phoneStatus === "copied" ? "Copied!" : phoneStatus === "error" ? "Copy failed" : "Copy #"}
                    </button>
                    <button
                      type="button"
                      className={`fc-copy-btn ${emailStatus === "copied" ? "copied" : ""} ${emailStatus === "error" ? "copy-error" : ""}`.trim()}
                      onClick={(e) => handleCopy(idx, "email", contact.email, e)}
                    >
                      {emailStatus === "copied" ? "Copied!" : emailStatus === "error" ? "Copy failed" : "Copy Email"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="panel-copy">
        <h2>Every contact, tactile and immediate.</h2>
        <p>
          Keep every phone number, email address, and record organized in one
          focused monochrome directory built for fast recall.
        </p>
      </div>
    </section>
  );
}

export default BrandPanel;
