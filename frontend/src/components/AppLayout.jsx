import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getInitials } from "../utils/initials";
import { getToken, removeToken } from "../utils/token";
import Icon from "./Icon";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";

function AppLayout({ user, userError = "", onRetryUser, wide = false, children }) {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const menuRef = useRef(null);
  const triggerRef = useRef(null);
  const menuItemRefs = useRef([]);
  const pendingFocusIdxRef = useRef(0);

  useEffect(() => {
    if (!menuOpen) return;

    const focusIdx = pendingFocusIdxRef.current;
    menuItemRefs.current[focusIdx]?.focus();

    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [menuOpen]);

  const openMenuAt = (index) => {
    if (menuOpen) {
      menuItemRefs.current[index]?.focus();
      return;
    }
    pendingFocusIdxRef.current = index;
    setMenuOpen(true);
  };

  const handleTriggerKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      openMenuAt(0);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      openMenuAt(1);
    }
  };

  const handleMenuKeyDown = (e) => {
    const items = menuItemRefs.current.filter(Boolean);
    if (items.length === 0) return;
    const currentIdx = items.indexOf(document.activeElement);

    if (e.key === "ArrowDown") {
      e.preventDefault();
      items[(currentIdx + 1) % items.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      items[(currentIdx - 1 + items.length) % items.length]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      items[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      items[items.length - 1]?.focus();
    }
  };

  const handleMenuBlur = (e) => {
    if (menuOpen && menuRef.current && !menuRef.current.contains(e.relatedTarget)) {
      setMenuOpen(false);
    }
  };

  const handleProfile = () => {
    setMenuOpen(false);
    navigate("/profile");
  };

  const handleLogout = () => {
    setMenuOpen(false);
    if (!removeToken() || getToken() !== null) {
      setLogoutError("Could not clear your session. Check your browser storage settings and try again.");
      return;
    }
    setLogoutError("");
    navigate("/login");
  };

  const initials = user ? getInitials(user) : "··";

  return (
    <div className={`app-shell ${wide ? "app-shell-locked" : ""}`.trim()}>
      <header className="topbar">
        <div className="topbar-left">
          <Link to="/home" style={{ textDecoration: "none" }} aria-label="Contact Management System Home">
            <Logo size={46} withWordmark compact />
          </Link>
        </div>

        <div className="topbar-center">
          {user && (
            <div className="topbar-welcome">
              <span className="topbar-welcome-text">
                Welcome back, <strong>{user.firstName || user.username}</strong>
              </span>
            </div>
          )}
        </div>

        <div className="topbar-right">
          <ThemeToggle />
          <div className="user-menu" ref={menuRef} onBlur={handleMenuBlur}>
            <button
              ref={triggerRef}
              type="button"
              className={`user-menu-trigger ${menuOpen ? "open" : ""}`.trim()}
              onClick={() => {
                if (menuOpen) {
                  setMenuOpen(false);
                } else {
                  openMenuAt(0);
                }
              }}
              onKeyDown={handleTriggerKeyDown}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label="Account menu"
            >
              <span className="user-menu-initials">{initials}</span>
              <span className="user-menu-arrow">
                <Icon name="chevronDown" />
              </span>
            </button>

            {menuOpen && (
              <div className="user-menu-dropdown" role="menu" onKeyDown={handleMenuKeyDown}>
                <button
                  ref={(el) => {
                    menuItemRefs.current[0] = el;
                  }}
                  type="button"
                  className="user-menu-item"
                  role="menuitem"
                  tabIndex={-1}
                  onClick={handleProfile}
                >
                  <Icon name="user" />
                  <span>Profile</span>
                </button>
                <div className="user-menu-divider" />
                <button
                  ref={(el) => {
                    menuItemRefs.current[1] = el;
                  }}
                  type="button"
                  className="user-menu-item"
                  role="menuitem"
                  tabIndex={-1}
                  onClick={handleLogout}
                >
                  <Icon name="logout" />
                  <span>Logout</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>
      <main className={`app-main ${wide ? "app-main-wide" : ""}`.trim()}>
        {logoutError && (
          <div className="user-load-alert" role="alert">
            <span>{logoutError}</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
              Try again
            </button>
          </div>
        )}
        {userError && !user && (
          <div className="user-load-alert" role="alert">
            <span>{userError}</span>
            {onRetryUser && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={onRetryUser}>
                Retry
              </button>
            )}
          </div>
        )}
        {children}
      </main>
    </div>
  );
}

export default AppLayout;
