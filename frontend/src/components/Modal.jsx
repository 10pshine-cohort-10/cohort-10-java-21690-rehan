import { useEffect, useId, useRef } from "react";
import "./Modal.css";

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

const modalStack = [];
let modalSeq = 0;
let openModalCount = 0;
let savedBodyOverflow = "";
let pendingBackTimer = null;
let pendingBackModalId = null;

function getFocusableElements(container) {
  if (!container) return [];
  return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
    (el) => !el.hasAttribute("disabled") && el.getAttribute("aria-hidden") !== "true"
  );
}

function getBaseHistoryState() {
  const state = window.history.state;
  return state && typeof state === "object" ? state : {};
}

function Modal({
  title,
  subtitle,
  onClose,
  dismissible = true,
  className = "",
  labelledBy,
  children,
}) {
  const titleId = useId();
  const subtitleId = useId();
  const modalRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const dismissibleRef = useRef(dismissible);

  useEffect(() => {
    onCloseRef.current = onClose;
    dismissibleRef.current = dismissible;
  }, [onClose, dismissible]);

  useEffect(() => {
    if (openModalCount === 0) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    openModalCount += 1;

    return () => {
      openModalCount = Math.max(0, openModalCount - 1);
      if (openModalCount === 0) {
        document.body.style.overflow = savedBodyOverflow;
      }
    };
  }, []);

  useEffect(() => {
    const modalId = ++modalSeq;
    const entryUrl = window.location.href;
    const entry = {
      id: modalId,
      url: entryUrl,
      closedByPop: false,
      onCloseRef,
      dismissibleRef,
    };

    const reusingSentinel =
      pendingBackTimer !== null &&
      window.history.state?.__cmsModalId === pendingBackModalId &&
      window.location.href === entryUrl;

    if (pendingBackTimer !== null) {
      window.clearTimeout(pendingBackTimer);
      pendingBackTimer = null;
      pendingBackModalId = null;
    }

    const nextState = { ...getBaseHistoryState(), __cmsModalId: modalId };
    if (reusingSentinel) {
      window.history.replaceState(nextState, "", entryUrl);
    } else {
      window.history.pushState(nextState, "", entryUrl);
    }

    modalStack.push(entry);

    const handlePopState = () => {
      if (modalStack[modalStack.length - 1] !== entry) return;
      if (window.history.state?.__cmsModalId === entry.id) return;

      if (!entry.dismissibleRef.current) {
        const guardState = { ...getBaseHistoryState(), __cmsModalId: entry.id };
        window.history.pushState(guardState, "", entry.url);
        return;
      }

      entry.closedByPop = true;
      entry.onCloseRef.current();
    };

    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
      const idx = modalStack.lastIndexOf(entry);
      if (idx !== -1) {
        modalStack.splice(idx, 1);
      }

      if (
        !entry.closedByPop &&
        window.history.state?.__cmsModalId === modalId &&
        window.location.href === entryUrl
      ) {
        pendingBackModalId = modalId;
        pendingBackTimer = window.setTimeout(() => {
          pendingBackTimer = null;
          pendingBackModalId = null;
          if (
            window.history.state?.__cmsModalId === modalId &&
            window.location.href === entryUrl
          ) {
            window.history.back();
          }
        }, 0);
      }
    };
  }, []);

  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const modalEl = modalRef.current;
    if (modalEl) {
      const focusables = getFocusableElements(modalEl);
      const firstBodyFocusable = focusables.find((el) => !el.classList.contains("modal-close"));
      (firstBodyFocusable || focusables[0] || modalEl).focus();
    }

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
        return;
      }

      if (e.key !== "Tab") return;

      const container = modalRef.current;
      if (!container) return;

      const focusables = getFocusableElements(container);
      if (focusables.length === 0) {
        e.preventDefault();
        container.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (!container.contains(active)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (e.shiftKey && (active === first || active === container)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (previousFocus && document.contains(previousFocus)) {
        previousFocus.focus();
      }
    };
  }, []);

  const hasTitle = title !== undefined && title !== null && title !== "";
  const headingId = labelledBy || (hasTitle ? titleId : undefined);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={dismissible ? onClose : undefined}
    >
      <div
        ref={modalRef}
        className={`modal ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        aria-describedby={subtitle ? subtitleId : undefined}
        tabIndex={-1}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="modal-close"
          onClick={onClose}
          aria-label="Close"
        >
          ×
        </button>
        {hasTitle && <h3 id={titleId}>{title}</h3>}
        {subtitle && (
          <p id={subtitleId} className="modal-sub">
            {subtitle}
          </p>
        )}
        {children}
      </div>
    </div>
  );
}

export default Modal;
