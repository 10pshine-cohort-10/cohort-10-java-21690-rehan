import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "./Icon";

function CompanySelect({ id, value, options, onChange, placeholder = "All companies" }) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const wrapRef = useRef(null);
  const triggerRef = useRef(null);
  const optionRefs = useRef([]);
  const focusOnOpenRef = useRef(false);

  const allItems = useMemo(() => ["", ...options], [options]);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const node = optionRefs.current[activeIndex];
    if (!node) return;
    if (focusOnOpenRef.current) {
      focusOnOpenRef.current = false;
      node.focus();
    }
    node.scrollIntoView({ block: "nearest" });
  }, [open, activeIndex]);

  const openMenu = () => {
    const idx = allItems.indexOf(value);
    setActiveIndex(idx >= 0 ? idx : 0);
    focusOnOpenRef.current = true;
    setOpen(true);
  };

  const toggleMenu = () => {
    if (open) {
      setOpen(false);
    } else {
      openMenu();
    }
  };

  const selectValue = (nextValue) => {
    onChange(nextValue);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const moveActive = (nextIndex) => {
    setActiveIndex(nextIndex);
    optionRefs.current[nextIndex]?.focus();
  };

  const handleKeyDown = (e) => {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        openMenu();
      }
      return;
    }

    const focusedIndex = optionRefs.current.indexOf(document.activeElement);
    const baseIndex = focusedIndex >= 0 ? focusedIndex : activeIndex;

    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      moveActive(Math.min(allItems.length - 1, baseIndex + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      moveActive(Math.max(0, baseIndex - 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      moveActive(0);
    } else if (e.key === "End") {
      e.preventDefault();
      moveActive(allItems.length - 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      selectValue(allItems[baseIndex] ?? "");
    }
  };

  const handleBlur = (e) => {
    if (open && wrapRef.current && !wrapRef.current.contains(e.relatedTarget)) {
      setOpen(false);
    }
  };

  return (
    <div className="company-select" ref={wrapRef} onKeyDown={handleKeyDown} onBlur={handleBlur}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className={`f-input company-select-trigger ${open ? "open" : ""}`.trim()}
        onClick={toggleMenu}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className={`company-select-value ${!value ? "is-placeholder" : ""}`.trim()}>
          {value || placeholder}
        </span>
        <span className="company-select-arrow" aria-hidden="true">
          <Icon name="chevronDown" />
        </span>
      </button>

      {open && (
        <div className="company-select-menu" role="listbox" aria-labelledby={id}>
          <button
            ref={(el) => {
              optionRefs.current[0] = el;
            }}
            type="button"
            role="option"
            tabIndex={activeIndex === 0 ? 0 : -1}
            aria-selected={value === ""}
            className={`company-select-option ${value === "" ? "selected" : ""} ${activeIndex === 0 ? "active" : ""}`.trim()}
            onFocus={() => setActiveIndex(0)}
            onClick={() => selectValue("")}
          >
            <span className="company-select-label">{placeholder}</span>
            {value === "" && (
              <span className="company-select-check" aria-hidden="true">
                <Icon name="check" />
              </span>
            )}
          </button>

          {options.length > 0 && (
            <>
              <div className="company-select-divider" />
              <div className="company-select-list">
                {options.map((comp, index) => {
                  const itemIndex = index + 1;
                  const isSelected = value === comp;
                  const isActive = activeIndex === itemIndex;
                  return (
                    <button
                      key={comp}
                      ref={(el) => {
                        optionRefs.current[itemIndex] = el;
                      }}
                      type="button"
                      role="option"
                      tabIndex={isActive ? 0 : -1}
                      aria-selected={isSelected}
                      className={`company-select-option ${isSelected ? "selected" : ""} ${isActive ? "active" : ""}`.trim()}
                      onFocus={() => setActiveIndex(itemIndex)}
                      onClick={() => selectValue(comp)}
                    >
                      <span className="company-select-label">{comp}</span>
                      {isSelected && (
                        <span className="company-select-check" aria-hidden="true">
                          <Icon name="check" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default CompanySelect;
