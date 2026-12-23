import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import CompanySelect from "../components/CompanySelect";
import ContactDetailsModal from "../components/ContactDetailsModal";
import CreateContactModal from "../components/CreateContactModal";
import DeleteContactModal from "../components/DeleteContactModal";
import EditContactModal from "../components/EditContactModal";
import Icon from "../components/Icon";
import { getMe } from "../services/authService";
import { getCompanies, getContacts } from "../services/contactService";
import { removeToken } from "../utils/token";
import "./Contacts.css";

const HEADER_HEIGHT = 36;
const ROW_HEIGHT = 44;

function todayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function msUntilNextMidnight() {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
  return Math.max(1000, next.getTime() - now.getTime());
}

function formatDate(iso) {
  if (!iso) return "—";
  return String(iso).slice(0, 10);
}

function displayName(contact) {
  const full = [contact.firstName, contact.lastName].filter(Boolean).join(" ");
  return (
    full ||
    contact.company ||
    contact.title ||
    contact.emails?.[0]?.email ||
    contact.phones?.[0]?.phone ||
    "Unnamed contact"
  );
}

function contactInitials(contact) {
  const first = contact.firstName?.trim()[0] || "";
  const last = contact.lastName?.trim()[0] || "";
  if (first || last) return (first + last).toUpperCase();
  const fallback = displayName(contact).replace(/[^a-zA-Z0-9]/g, "");
  return fallback.slice(0, 2).toUpperCase() || "?";
}

function createInitialFilters() {
  return {
    firstName: "",
    lastName: "",
    contact: "",
    company: "",
    companyQuery: "",
    dateFrom: "",
    dateTo: "",
    dateToTouched: false,
    sort: "company-asc",
  };
}

function parsePageParam(searchParams) {
  const raw = Number.parseInt(searchParams.get("page") || "1", 10);
  if (!Number.isFinite(raw) || raw < 1) return 0;
  return raw - 1;
}

function Home() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const page = parsePageParam(searchParams);
  const [today, setToday] = useState(() => todayIso());
  const tableWrapRef = useRef(null);
  const pageSizeRef = useRef(null);
  const setSearchParamsRef = useRef(setSearchParams);

  const [user, setUser] = useState(null);
  const [userError, setUserError] = useState("");
  const [userTries, setUserTries] = useState(0);
  const [companies, setCompanies] = useState([]);
  const [companiesError, setCompaniesError] = useState("");
  const [companiesTries, setCompaniesTries] = useState(0);
  const [data, setData] = useState(null);
  const [pageSize, setPageSize] = useState(null);
  const [settledKey, setSettledKey] = useState(null);
  const [error, setError] = useState("");
  const [tries, setTries] = useState(0);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState("name");
  const [filters, setFilters] = useState(createInitialFilters);
  const [debouncedFilters, setDebouncedFilters] = useState(filters);
  const filtersPending = filters !== debouncedFilters;

  const [selectedId, setSelectedId] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [createSession, setCreateSession] = useState(0);
  const createSessionRef = useRef(0);
  const [editingContact, setEditingContact] = useState(null);
  const [editSession, setEditSession] = useState(0);
  const editSessionRef = useRef(0);
  const [deletingContact, setDeletingContact] = useState(null);
  const [deleteSession, setDeleteSession] = useState(0);
  const deleteSessionRef = useRef(0);

  useEffect(() => {
    setSearchParamsRef.current = setSearchParams;
  }, [setSearchParams]);

  useEffect(() => {
    const syncToday = () => {
      const current = todayIso();
      setToday((prev) => (prev === current ? prev : current));
    };

    const timer = window.setTimeout(syncToday, msUntilNextMidnight());
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        syncToday();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", syncToday);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", syncToday);
    };
  }, [today]);

  const setUrlPage = (nextPage, replace = false) => {
    setSearchParamsRef.current(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (nextPage <= 0) {
          next.delete("page");
        } else {
          next.set("page", String(nextPage + 1));
        }
        return next;
      },
      { replace }
    );
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedFilters(filters);
    }, 180);
    return () => clearTimeout(timer);
  }, [filters]);

  useEffect(() => {
    const node = tableWrapRef.current;
    if (!node) return;

    const computeSize = () => {
      const theadHeight =
        node.querySelector("thead")?.getBoundingClientRect().height || HEADER_HEIGHT;
      const usable = node.clientHeight - theadHeight - 2;
      if (usable <= 0) return;
      const fit = Math.max(1, Math.min(50, Math.floor(usable / ROW_HEIGHT)));
      if (pageSizeRef.current === fit) return;
      const hadSize = pageSizeRef.current !== null;
      pageSizeRef.current = fit;
      setPageSize(fit);
      if (hadSize) {
        setUrlPage(0, true);
      }
    };

    computeSize();
    const observer = new ResizeObserver(computeSize);
    observer.observe(node);
    window.addEventListener("resize", computeSize);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", computeSize);
    };
  }, []);

  useEffect(() => {
    let active = true;
    getMe()
      .then((res) => {
        if (!active) return;
        setUser(res.data);
        setUserError("");
      })
      .catch((err) => {
        if (!active) return;
        const status = err.response?.status;
        if (status === 401 || status === 403) {
          removeToken();
          navigate("/login");
          return;
        }
        setUserError(err.response?.data?.message || "Could not load your account details");
      });
    return () => {
      active = false;
    };
  }, [navigate, userTries]);

  useEffect(() => {
    let active = true;
    getCompanies()
      .then((res) => {
        if (!active) return;
        setCompanies(res.data || []);
        setCompaniesError("");
      })
      .catch((err) => {
        if (!active) return;
        const status = err.response?.status;
        if (status === 401 || status === 403) {
          removeToken();
          navigate("/login");
          return;
        }
        setCompaniesError(err.response?.data?.message || "Could not load companies");
      });
    return () => {
      active = false;
    };
  }, [navigate, tries, companiesTries]);

  const requestKey = useMemo(() => {
    if (pageSize === null) return null;
    return JSON.stringify([page, pageSize, debouncedFilters, tries, today]);
  }, [page, pageSize, debouncedFilters, tries, today]);

  const loading = requestKey === null || settledKey !== requestKey;

  useEffect(() => {
    if (pageSize === null) return;
    let active = true;

    const useDateFilter = Boolean(debouncedFilters.dateFrom || debouncedFilters.dateToTouched);
    const effectiveDebouncedDateTo = debouncedFilters.dateToTouched
      ? debouncedFilters.dateTo
      : today;
    const params = {
      page,
      size: pageSize,
      firstName: debouncedFilters.firstName.trim(),
      lastName: debouncedFilters.lastName.trim(),
      contact: debouncedFilters.contact.trim(),
      company: debouncedFilters.company,
      companyQuery: debouncedFilters.companyQuery.trim(),
      dateFrom: useDateFilter ? debouncedFilters.dateFrom : "",
      dateTo: useDateFilter ? effectiveDebouncedDateTo : "",
      sort: debouncedFilters.sort,
    };

    getContacts(params)
      .then((res) => {
        if (!active) return;
        const serverTotalPages = res.data?.totalPages || 0;
        if (page >= Math.max(serverTotalPages, 1)) {
          setUrlPage(Math.max(serverTotalPages - 1, 0), true);
          return;
        }
        setData(res.data);
        setError("");
        setSettledKey(requestKey);
      })
      .catch((err) => {
        if (!active) return;
        const status = err.response?.status;
        if (status === 401 || status === 403) {
          removeToken();
          navigate("/login");
          return;
        }
        setError(err.response?.data?.message || "Could not load your contacts");
        setSettledKey(requestKey);
      });

    return () => {
      active = false;
    };
  }, [navigate, page, pageSize, debouncedFilters, tries, today, requestKey]);

  const updateFilter = (key, value) => {
    if (page !== 0) setUrlPage(0, true);
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleDateFromChange = (value) => {
    if (page !== 0) setUrlPage(0, true);
    setFilters((prev) => ({
      ...prev,
      dateFrom: value,
    }));
  };

  const handleDateToChange = (value) => {
    if (page !== 0) setUrlPage(0, true);
    if (!value || value === today) {
      setFilters((prev) => ({ ...prev, dateTo: "", dateToTouched: false }));
    } else {
      setFilters((prev) => ({ ...prev, dateTo: value, dateToTouched: true }));
    }
  };

  const resetAllFilters = () => {
    const fresh = createInitialFilters();
    if (page !== 0) setUrlPage(0, true);
    setFilters(fresh);
    setDebouncedFilters(fresh);
  };

  const removeChip = (key) => {
    if (page !== 0) setUrlPage(0, true);
    setFilters((prev) => {
      if (key === "dateRange") {
        return { ...prev, dateFrom: "", dateTo: "", dateToTouched: false };
      }
      return { ...prev, [key]: "" };
    });
  };

  const effectiveDateTo = filters.dateToTouched ? filters.dateTo : today;

  const activeChips = [];
  if (filters.firstName.trim()) activeChips.push({ key: "firstName", label: `First: ${filters.firstName.trim()}` });
  if (filters.lastName.trim()) activeChips.push({ key: "lastName", label: `Last: ${filters.lastName.trim()}` });
  if (filters.contact.trim()) activeChips.push({ key: "contact", label: `Contact: ${filters.contact.trim()}` });
  if (filters.company) activeChips.push({ key: "company", label: `Company: ${filters.company}` });
  if (filters.companyQuery.trim()) activeChips.push({ key: "companyQuery", label: `Company ~ ${filters.companyQuery.trim()}` });
  if (filters.dateFrom || filters.dateToTouched) {
    activeChips.push({
      key: "dateRange",
      label: `${filters.dateFrom || "Start"} → ${effectiveDateTo}`,
    });
  }

  const handleRetry = () => {
    setError("");
    setTries((prev) => prev + 1);
  };

  const handleRetryUser = () => {
    setUserError("");
    setUserTries((prev) => prev + 1);
  };

  const handleRetryCompanies = () => {
    setCompaniesError("");
    setCompaniesTries((prev) => prev + 1);
  };

  const goToPage = (nextPage) => {
    if (filtersPending || nextPage === page) return;
    setError("");
    setUrlPage(nextPage, false);
  };

  const openCreateModal = () => {
    const nextSession = createSessionRef.current + 1;
    createSessionRef.current = nextSession;
    setCreateSession(nextSession);
    setShowCreate(true);
  };

  const closeCreateModal = () => {
    createSessionRef.current += 1;
    setShowCreate(false);
  };

  const handleCreated = (sessionId) => {
    if (createSessionRef.current === sessionId) {
      setShowCreate(false);
    }
    setError("");
    if (page !== 0) setUrlPage(0, true);
    setTries((prev) => prev + 1);
  };

  const openEditModal = (contact) => {
    const nextSession = editSessionRef.current + 1;
    editSessionRef.current = nextSession;
    setEditSession(nextSession);
    setEditingContact(contact);
  };

  const closeEditModal = () => {
    editSessionRef.current += 1;
    setEditingContact(null);
  };

  const handleUpdated = () => {
    setError("");
    setTries((prev) => prev + 1);
  };

  const openDeleteModal = (contact) => {
    const nextSession = deleteSessionRef.current + 1;
    deleteSessionRef.current = nextSession;
    setDeleteSession(nextSession);
    setDeletingContact(contact);
  };

  const closeDeleteModal = () => {
    deleteSessionRef.current += 1;
    setDeletingContact(null);
  };

  const handleDeleted = (sessionId, deletedId) => {
    if (deleteSessionRef.current === sessionId) {
      setDeletingContact(null);
    }
    if (selectedId === deletedId) {
      setSelectedId(null);
    }
    setError("");
    setTries((prev) => prev + 1);
  };

  const handleFilterBodyClick = (e) => {
    if (
      e.target.closest(
        "button, input, select, textarea, label, a, [role='tab'], [role='listbox'], [role='option'], .company-select"
      )
    ) {
      return;
    }
    setSidebarOpen(false);
  };

  const contacts = data?.content || [];
  const visibleContacts = pageSize ? contacts.slice(0, pageSize) : contacts;
  const selectedContact = selectedId !== null
    ? contacts.find((item) => item.id === selectedId) || null
    : null;
  const totalElements = data?.totalElements || 0;
  const totalPages = Math.max(1, data?.totalPages || 0);
  const currentPage = data?.page || 0;

  return (
    <AppLayout user={user} userError={userError} onRetryUser={handleRetryUser} wide>
      <div className="contacts-workspace">
        <aside className={`filter-sidebar ${sidebarOpen ? "open" : ""}`.trim()}>
          <button
            type="button"
            className="filter-bar-top"
            onClick={() => setSidebarOpen((prev) => !prev)}
            aria-expanded={sidebarOpen}
          >
            <span className="filter-bar-title">
              <Icon name="filter" />
              <span className="filter-bar-text">Filter Contact Details</span>
            </span>
            <span className="filter-bar-right">
              {activeChips.length > 0 && (
                <span className="filter-count-dot">{activeChips.length}</span>
              )}
              <span className="filter-chevron" aria-hidden="true">
                <Icon name="chevronLeft" />
              </span>
            </span>
          </button>

          {sidebarOpen && (
            <div className="filter-body" onClick={handleFilterBodyClick}>
              <div className="filter-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "name"}
                  className={`filter-tab ${activeTab === "name" ? "active" : ""}`.trim()}
                  onClick={() => setActiveTab("name")}
                >
                  By Name
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "company"}
                  className={`filter-tab ${activeTab === "company" ? "active" : ""}`.trim()}
                  onClick={() => setActiveTab("company")}
                >
                  Company &amp; Date
                </button>
              </div>

              {activeTab === "name" ? (
                <div className="filter-pane" role="tabpanel">
                  <div className="f-group">
                    <label className="f-label" htmlFor="filterFirstName">Filter by first name</label>
                    <input
                      id="filterFirstName"
                      className="f-input"
                      type="text"
                      placeholder="Type first name (e.g. Sarah)"
                      value={filters.firstName}
                      onChange={(e) => updateFilter("firstName", e.target.value)}
                    />
                  </div>

                  <div className="f-group">
                    <label className="f-label" htmlFor="filterLastName">Filter by last name</label>
                    <input
                      id="filterLastName"
                      className="f-input"
                      type="text"
                      placeholder="Type last name (e.g. Khan)"
                      value={filters.lastName}
                      onChange={(e) => updateFilter("lastName", e.target.value)}
                    />
                  </div>

                  <div className="f-group">
                    <label className="f-label" htmlFor="filterContact">Email or phone</label>
                    <input
                      id="filterContact"
                      className="f-input"
                      type="text"
                      placeholder="Search email or number"
                      value={filters.contact}
                      onChange={(e) => updateFilter("contact", e.target.value)}
                    />
                  </div>
                </div>
              ) : (
                <div className="filter-pane" role="tabpanel">
                  <div className="f-group">
                    <label className="f-label" htmlFor="filterCompanySelect">Select company</label>
                    <CompanySelect
                      id="filterCompanySelect"
                      value={filters.company}
                      options={companies}
                      onChange={(val) => updateFilter("company", val)}
                    />
                    {companiesError && (
                      <div className="filter-inline-error" role="alert">
                        <span>{companiesError}</span>
                        <button
                          type="button"
                          className="btn-link"
                          onClick={handleRetryCompanies}
                        >
                          Retry
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="f-group">
                    <label className="f-label" htmlFor="filterCompanyInput">Type company name</label>
                    <input
                      id="filterCompanyInput"
                      className="f-input"
                      type="text"
                      placeholder="Type company (e.g. Acme)"
                      value={filters.companyQuery}
                      onChange={(e) => updateFilter("companyQuery", e.target.value)}
                    />
                  </div>

                  <div className="f-group">
                    <label className="f-label" htmlFor="filterDateFrom">From date</label>
                    <input
                      id="filterDateFrom"
                      className="f-input mono"
                      type="date"
                      max={today}
                      value={filters.dateFrom}
                      onChange={(e) => handleDateFromChange(e.target.value)}
                    />
                  </div>

                  <div className="f-group">
                    <label className="f-label" htmlFor="filterDateTo">
                      To date <span className="f-hint">(defaults to today)</span>
                    </label>
                    <input
                      id="filterDateTo"
                      className="f-input mono"
                      type="date"
                      max={today}
                      value={effectiveDateTo}
                      onChange={(e) => handleDateToChange(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="filter-divider" />

              <div className="f-group">
                <label className="f-label" htmlFor="sortSelect">Sort contacts by</label>
                <select
                  id="sortSelect"
                  className="f-input"
                  value={filters.sort}
                  onChange={(e) => updateFilter("sort", e.target.value)}
                >
                  <option value="company-asc">Company Name (A–Z)</option>
                  <option value="company-desc">Company Name (Z–A)</option>
                  <option value="first-asc">First Name (A–Z)</option>
                  <option value="last-asc">Last Name (A–Z)</option>
                  <option value="date-desc">Date Added (Newest)</option>
                  <option value="date-asc">Date Added (Oldest)</option>
                </select>
              </div>

              <div className="filter-footer">
                <span className="filter-match-label mono">
                  {totalElements} {totalElements === 1 ? "contact" : "contacts"} matched
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm btn-block"
                  onClick={resetAllFilters}
                >
                  Reset all filters
                </button>
              </div>
            </div>
          )}
        </aside>

        <section className="surface-card contacts-board">
          <div className="surface-card-head contacts-head">
            <div>
              <h2>Contacts</h2>
              <p className="surface-card-sub">Directory records linked to your workspace</p>
            </div>
            <div className="contacts-head-right">
              {activeChips.length > 0 && (
                <div className="active-chips">
                  {activeChips.map((chip) => (
                    <span key={chip.key} className="filter-chip">
                      {chip.label}
                      <button
                        type="button"
                        onClick={() => removeChip(chip.key)}
                        aria-label={`Remove ${chip.label}`}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <span className="pill-badge">
                {totalElements} {totalElements === 1 ? "RECORD" : "RECORDS"}
              </span>
            </div>
          </div>

          <div className="contacts-content">
            <div
              ref={tableWrapRef}
              className={`data-table-wrap contacts-table-wrap ${loading && data ? "contacts-loading" : ""}`.trim()}
            >
              <table className="data-table contacts-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Company</th>
                    <th>Title</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>Added</th>
                    <th className="contacts-col-action">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {error ? (
                    <tr>
                      <td colSpan={7} className="table-state-cell">
                        <div className="table-error-inline">
                          <p className="error">{error}</p>
                          <button type="button" className="btn btn-primary btn-sm" onClick={handleRetry}>
                            Try again
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : loading && !data ? (
                    <tr>
                      <td colSpan={7} className="table-state-cell">
                        <span className="table-loading-inline">
                          <span className="spinner" /> Loading contacts...
                        </span>
                      </td>
                    </tr>
                  ) : visibleContacts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="table-state-cell">
                        {activeChips.length > 0
                          ? "No contacts found for the selected filters."
                          : "No contacts yet. Click + to add your first contact."}
                      </td>
                    </tr>
                  ) : (
                    visibleContacts.map((contact) => {
                      const mainEmail = contact.emails?.[0]?.email || "—";
                      const mainPhone = contact.phones?.[0]?.phone || "—";
                      return (
                        <tr
                          key={contact.id}
                          className="contact-row"
                          tabIndex={0}
                          onClick={() => setSelectedId(contact.id)}
                          onKeyDown={(e) => {
                            if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                              e.preventDefault();
                              setSelectedId(contact.id);
                            }
                          }}
                        >
                          <td>
                            <div className="contact-name-cell">
                              <span className="contact-avatar">{contactInitials(contact)}</span>
                              <span className="contact-name-text">{displayName(contact)}</span>
                            </div>
                          </td>
                          <td>
                            {contact.company ? (
                              <span className="company-pill">{contact.company}</span>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="contact-title-cell">{contact.title || "—"}</td>
                          <td className="mono contact-meta-cell">{mainEmail}</td>
                          <td className="mono contact-meta-cell">{mainPhone}</td>
                          <td className="mono contact-date-cell">{formatDate(contact.createdAt)}</td>
                          <td className="contacts-col-action">
                            <div className="contacts-row-actions">
                              <button
                                type="button"
                                className="contact-row-icon-btn"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditModal(contact);
                                }}
                                aria-label={`Edit ${displayName(contact)}`}
                                title="Edit contact"
                              >
                                <Icon name="edit" />
                              </button>
                              <button
                                type="button"
                                className="contact-row-icon-btn contact-row-icon-danger"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openDeleteModal(contact);
                                }}
                                aria-label={`Delete ${displayName(contact)}`}
                                title="Delete contact"
                              >
                                <Icon name="trash" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="contacts-pagination" role="navigation" aria-label="Contacts pagination">
              <button
                type="button"
                className="page-nav-btn"
                disabled={loading || filtersPending || currentPage <= 0}
                onClick={() => goToPage(currentPage - 1)}
                aria-label="Previous page"
                title="Previous page"
              >
                <Icon name="chevronLeft" />
              </button>
              <span className="contacts-page-info mono">
                Page {currentPage + 1} of {totalPages}
              </span>
              <button
                type="button"
                className="page-nav-btn"
                disabled={loading || filtersPending || currentPage + 1 >= totalPages}
                onClick={() => goToPage(currentPage + 1)}
                aria-label="Next page"
                title="Next page"
              >
                <Icon name="chevronRight" />
              </button>
            </div>
          </div>

          <button
            type="button"
            className="contact-fab"
            onClick={openCreateModal}
            aria-label="New contact"
            title="New contact"
          >
            <span className="contact-fab-plus" aria-hidden="true">+</span>
          </button>
        </section>
      </div>

      {selectedId !== null && (
        <ContactDetailsModal
          key={selectedId}
          contactId={selectedId}
          initialContact={selectedContact}
          onClose={() => setSelectedId(null)}
          onEdit={(contact) => {
            setSelectedId(null);
            openEditModal(contact);
          }}
          onDelete={(contact) => {
            setSelectedId(null);
            openDeleteModal(contact);
          }}
        />
      )}

      {showCreate && (
        <CreateContactModal
          onClose={closeCreateModal}
          onCreated={() => handleCreated(createSession)}
        />
      )}

      {editingContact !== null && (
        <EditContactModal
          key={editSession}
          contactId={editingContact.id}
          initialContact={editingContact}
          onClose={closeEditModal}
          onUpdated={handleUpdated}
        />
      )}

      {deletingContact !== null && (
        <DeleteContactModal
          key={deleteSession}
          contact={deletingContact}
          onClose={closeDeleteModal}
          onDeleted={(deletedId) => handleDeleted(deleteSession, deletedId)}
        />
      )}
    </AppLayout>
  );
}

export default Home;
