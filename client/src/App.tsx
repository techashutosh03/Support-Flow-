import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  BrowserRouter,
  Link,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams
} from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { GoogleLogin } from "@react-oauth/google";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Inbox,
  LifeBuoy,
  LogOut,
  MessageSquare,
  Plus,
  Search
} from "lucide-react";
import { api, errorMessage } from "./api";
import { AuthProvider, useAuth } from "./auth";

type Status = "open" | "in_progress" | "resolved" | "closed";
type Priority = "low" | "medium" | "high" | "urgent";
type Category = "account" | "billing" | "technical" | "general";

type Ticket = {
  id: string;
  ownerId: string;
  owner: { name: string; email: string } | null;
  title: string;
  description: string;
  category: Category;
  priority: Priority;
  status: Status;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
};

type CommentItem = {
  id: string;
  body: string;
  createdAt: string;
  author: { id: string; name: string; role: string };
};

type ActivityItem = {
  id: string;
  type: string;
  message: string;
  createdAt: string;
  actor: { id: string; name: string };
};

const statuses: Status[] = ["open", "in_progress", "resolved", "closed"];
const priorities: Priority[] = ["low", "medium", "high", "urgent"];
const categories: Category[] = ["account", "billing", "technical", "general"];

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route
            path="/login"
            element={
              <Guest>
                <AuthForm mode="login" />
              </Guest>
            }
          />
          <Route
            path="/register"
            element={
              <Guest>
                <AuthForm mode="register" />
              </Guest>
            }
          />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          <Route element={<RequireAuth />}>
            <Route element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="tickets/new" element={<CreateTicket />} />
              <Route path="tickets/:id" element={<TicketDetails />} />
              <Route element={<RequireAdmin />}>
                <Route path="admin" element={<AdminPage />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

function RequireAuth() {
  const { user, ready } = useAuth();
  if (!ready) return <ScreenMessage>Loading SupportFlow…</ScreenMessage>;
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}

function RequireAdmin() {
  const { user } = useAuth();
  return user?.role === "admin" ? <Outlet /> : <Navigate to="/" replace />;
}

function Guest({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  if (!ready) return <ScreenMessage>Loading SupportFlow…</ScreenMessage>;
  return user ? <Navigate to="/" replace /> : <>{children}</>;
}

function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  async function signOut() {
    await logout();
    navigate("/login");
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link to="/" className="brand">
          <span className="brand-mark">
            <LifeBuoy size={16} strokeWidth={2} />
          </span>
          <span>SupportFlow</span>
        </Link>

        <nav className="nav-links">
          <Link to="/">Tickets</Link>
          {user?.role === "admin" && <Link to="/admin">Admin</Link>}
          <Link to="/tickets/new" className="button button-small">
            <Plus size={14} strokeWidth={2} />
            <span>New ticket</span>
          </Link>
        </nav>

        <div className="account-menu">
          <span className="avatar">{user?.name?.slice(0, 1).toUpperCase()}</span>
          <span className="account-name">{user?.name}</span>
          <button
            className="button button-quiet button-small"
            onClick={signOut}
            title="Log out"
          >
            <LogOut size={13} strokeWidth={1.75} />
            <span>Log out</span>
          </button>
        </div>
      </header>

      <div className="page-wrap">
        <AnimatePresence mode="wait">
          <motion.main
            key={location.pathname}
            className="page"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
          >
            <Outlet />
          </motion.main>
        </AnimatePresence>
      </div>
    </div>
  );
}

function Home() {
  const { user } = useAuth();
  return user?.role === "admin" ? <AdminPage /> : <TicketList />;
}

function ScreenMessage({ children }: { children: ReactNode }) {
  return <div className="screen-message">{children}</div>;
}

function PageHeading({
  eyebrow,
  title,
  description,
  action
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

function AdminPage() {
  const [stats, setStats] = useState<{
    total: number;
    status: Record<string, number>;
    priority: Record<string, number>;
  } | null>(null);

  useEffect(() => {
    api.get("/tickets/admin/stats").then(({ data }) => setStats(data));
  }, []);

  return (
    <>
      <PageHeading
        eyebrow="Administration"
        title="Ticket overview"
        description="Review incoming requests, priorities, and system workload."
      />

      <section className="stats-grid">
        <StatCard label="Total tickets" value={stats?.total ?? "—"} />
        <StatCard label="Open" value={stats?.status?.open ?? 0} />
        <StatCard label="In progress" value={stats?.status?.in_progress ?? 0} />
        <StatCard label="Resolved" value={stats?.status?.resolved ?? 0} />
      </section>

      <TicketList admin />
    </>
  );
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="stat-card card">
      <span className="muted">{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function TicketList({ admin = false }: { admin?: boolean }) {
  const [filters, setFilters] = useState({
    q: "",
    status: "",
    priority: "",
    category: ""
  });
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<Ticket[]>([]);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const timer = window.setTimeout(() => {
      setLoading(true);
      api
        .get("/tickets", {
          params: {
            ...filters,
            q: filters.q || undefined,
            status: filters.status || undefined,
            priority: filters.priority || undefined,
            category: filters.category || undefined,
            page,
            limit: 10
          }
        })
        .then(({ data }) => {
          if (!active) return;
          setItems(data.items);
          setPages(Math.max(1, data.pages));
          setError("");
        })
        .catch((e) => active && setError(errorMessage(e)))
        .finally(() => active && setLoading(false));
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [filters, page]);

  function updateFilter(key: keyof typeof filters, value: string) {
    setPage(1);
    setFilters((current) => ({ ...current, [key]: value }));
  }

  return (
    <section className="section">
      <PageHeading
        title={admin ? "All tickets" : "My tickets"}
        description={
          admin
            ? "Filter and triage tickets submitted across the organization."
            : "Track your requests and read updates from support specialists."
        }
        action={
          !admin && (
            <Link className="button" to="/tickets/new">
              <Plus size={15} strokeWidth={2} />
              <span>Create ticket</span>
            </Link>
          )
        }
      />

      <div className="filters card">
        <div className="search-input-wrap">
          <Search size={15} strokeWidth={1.75} />
          <input
            aria-label="Search tickets"
            placeholder="Search tickets by title or content…"
            value={filters.q}
            onChange={(e) => updateFilter("q", e.target.value)}
          />
        </div>

        <select
          aria-label="Filter by status"
          value={filters.status}
          onChange={(e) => updateFilter("status", e.target.value)}
        >
          <option value="">All statuses</option>
          {statuses.map((value) => (
            <option key={value} value={value}>
              {label(value)}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by priority"
          value={filters.priority}
          onChange={(e) => updateFilter("priority", e.target.value)}
        >
          <option value="">All priorities</option>
          {priorities.map((value) => (
            <option key={value} value={value}>
              {label(value)}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by category"
          value={filters.category}
          onChange={(e) => updateFilter("category", e.target.value)}
        >
          <option value="">All categories</option>
          {categories.map((value) => (
            <option key={value} value={value}>
              {label(value)}
            </option>
          ))}
        </select>
      </div>

      {error && <p className="notice notice-error">{error}</p>}

      {loading ? (
        <ScreenMessage>Loading tickets…</ScreenMessage>
      ) : items.length ? (
        <div className="ticket-list">
          {items.map((ticket) => (
            <TicketCard key={ticket.id} ticket={ticket} admin={admin} />
          ))}
        </div>
      ) : (
        <div className="empty-state card">
          <span className="empty-icon">
            <Inbox size={22} strokeWidth={1.5} />
          </span>
          <h2>No tickets found</h2>
          <p>Try adjusting your search criteria or submit a new ticket.</p>
        </div>
      )}

      {pages > 1 && (
        <div className="pagination">
          <button
            className="button button-quiet button-small"
            disabled={page <= 1}
            onClick={() => setPage((value) => value - 1)}
          >
            <ChevronLeft size={14} />
            <span>Previous</span>
          </button>
          <span className="muted">
            Page {page} of {pages}
          </span>
          <button
            className="button button-quiet button-small"
            disabled={page >= pages}
            onClick={() => setPage((value) => value + 1)}
          >
            <span>Next</span>
            <ChevronRight size={14} />
          </button>
        </div>
      )}
    </section>
  );
}

function TicketCard({ ticket, admin }: { ticket: Ticket; admin: boolean }) {
  return (
    <Link to={`/tickets/${ticket.id}`} className="ticket-card card">
      <div className="ticket-card-top">
        <span className={`badge status-${ticket.status}`}>
          <span className={`badge-dot dot-${ticket.status}`} />
          {label(ticket.status)}
        </span>
        <span className={`badge priority-${ticket.priority}`}>
          {label(ticket.priority)} priority
        </span>
        <span className="badge badge-neutral">{label(ticket.category)}</span>
      </div>

      <h3>{ticket.title}</h3>
      <p className="ticket-description">{ticket.description}</p>

      <div className="ticket-card-bottom">
        {admin && ticket.owner && <span>Submitted by {ticket.owner.name}</span>}
        <span>Created {new Date(ticket.createdAt).toLocaleDateString()}</span>
      </div>
    </Link>
  );
}

function CreateTicket() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "technical" as Category,
    priority: "medium" as Priority
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      const { data } = await api.post("/tickets", form);
      navigate(`/tickets/${data.ticket.id}`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="form-page">
      <PageHeading
        eyebrow="New request"
        title="Create a support ticket"
        description="Describe the issue clearly so our support team can assist promptly."
      />

      <form className="card form-card" onSubmit={submit}>
        <label>
          Title
          <input
            required
            minLength={3}
            maxLength={120}
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Brief summary of the problem"
          />
        </label>

        <div className="field-row">
          <label>
            Category
            <select
              value={form.category}
              onChange={(e) =>
                setForm({ ...form, category: e.target.value as Category })
              }
            >
              {categories.map((value) => (
                <option key={value} value={value}>
                  {label(value)}
                </option>
              ))}
            </select>
          </label>

          <label>
            Priority
            <select
              value={form.priority}
              onChange={(e) =>
                setForm({ ...form, priority: e.target.value as Priority })
              }
            >
              {priorities.map((value) => (
                <option key={value} value={value}>
                  {label(value)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label>
          Description
          <textarea
            required
            minLength={10}
            maxLength={5000}
            rows={6}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Detailed description of the steps taken and what occurred."
          />
        </label>

        {error && <p className="notice notice-error">{error}</p>}

        <button className="button" disabled={saving}>
          {saving ? "Submitting…" : "Submit ticket"}
        </button>
      </form>
    </section>
  );
}

function TicketDetails() {
  const { id = "" } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [error, setError] = useState("");
  const [comment, setComment] = useState("");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({
    title: "",
    description: "",
    category: "technical" as Category
  });

  async function load() {
    const [ticketResponse, commentResponse, activityResponse] = await Promise.all([
      api.get<{ ticket: Ticket }>(`/tickets/${id}`),
      api.get<{ items: CommentItem[] }>(`/tickets/${id}/comments`),
      api.get<{ items: ActivityItem[] }>(`/tickets/${id}/activity`)
    ]);

    setTicket(ticketResponse.data.ticket);
    setComments(commentResponse.data.items);
    setActivity(activityResponse.data.items);
  }

  useEffect(() => {
    let active = true;

    Promise.all([
      api.get<{ ticket: Ticket }>(`/tickets/${id}`),
      api.get<{ items: CommentItem[] }>(`/tickets/${id}/comments`),
      api.get<{ items: ActivityItem[] }>(`/tickets/${id}/activity`)
    ])
      .then(([t, c, a]) => {
        if (!active) return;
        setTicket(t.data.ticket);
        setComments(c.data.items);
        setActivity(a.data.items);
      })
      .catch((e) => active && setError(errorMessage(e)));

    return () => {
      active = false;
    };
  }, [id]);

  if (!ticket) {
    return <ScreenMessage>{error || "Loading ticket…"}</ScreenMessage>;
  }

  const isAdmin = user?.role === "admin";
  const isOwner = user?.id === ticket.ownerId;
  const canEdit = isAdmin || (isOwner && ticket.status === "open");
  const canDelete = isAdmin || (isOwner && ticket.status === "open");

  async function addComment(event: FormEvent) {
    event.preventDefault();
    try {
      await api.post(`/tickets/${id}/comments`, { body: comment });
      setComment("");
      await load();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    try {
      const { data } = await api.patch(`/tickets/${id}`, draft);
      setTicket(data.ticket);
      setEditing(false);
      await load();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  async function updateStatus(status: Status) {
    try {
      const { data } = await api.patch(`/tickets/${id}/status`, { status });
      setTicket(data.ticket);
      await load();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  async function updatePriority(priority: Priority) {
    try {
      const { data } = await api.patch(`/tickets/${id}/priority`, { priority });
      setTicket(data.ticket);
      await load();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  async function deleteTicket() {
    if (!window.confirm("Delete this ticket? This cannot be undone.")) return;

    try {
      await api.delete(`/tickets/${id}`);
      navigate("/");
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <section>
      <Link className="back-link" to="/">
        <ArrowLeft size={14} strokeWidth={2} />
        <span>Back to tickets</span>
      </Link>

      <div className="detail-grid">
        <div>
          <div className="card detail-card">
            <div className="ticket-card-top">
              <span className={`badge status-${ticket.status}`}>
                <span className={`badge-dot dot-${ticket.status}`} />
                {label(ticket.status)}
              </span>
              <span className={`badge priority-${ticket.priority}`}>
                {label(ticket.priority)} priority
              </span>
              <span className="badge badge-neutral">
                {label(ticket.category)}
              </span>
            </div>

            <h1>{ticket.title}</h1>
            <p className="muted">
              Created {new Date(ticket.createdAt).toLocaleString()}
              {ticket.owner && ` · Submitted by ${ticket.owner.name}`}
            </p>

            {editing ? (
              <form className="form-stack" onSubmit={saveEdit}>
                <label>
                  Title
                  <input
                    required
                    value={draft.title}
                    onChange={(e) =>
                      setDraft({ ...draft, title: e.target.value })
                    }
                  />
                </label>

                <label>
                  Category
                  <select
                    value={draft.category}
                    onChange={(e) =>
                      setDraft({ ...draft, category: e.target.value as Category })
                    }
                  >
                    {categories.map((value) => (
                      <option key={value} value={value}>
                        {label(value)}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Description
                  <textarea
                    required
                    rows={5}
                    value={draft.description}
                    onChange={(e) =>
                      setDraft({ ...draft, description: e.target.value })
                    }
                  />
                </label>

                <div className="button-row">
                  <button className="button">Save changes</button>
                  <button
                    type="button"
                    className="button button-quiet"
                    onClick={() => setEditing(false)}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <p className="ticket-body">{ticket.description}</p>
            )}

            <div className="button-row">
              {canEdit && !editing && (
                <button
                  className="button button-quiet"
                  onClick={() => {
                    setDraft({
                      title: ticket.title,
                      description: ticket.description,
                      category: ticket.category
                    });
                    setEditing(true);
                  }}
                >
                  Edit details
                </button>
              )}

              {canDelete && (
                <button className="button button-danger" onClick={deleteTicket}>
                  Delete ticket
                </button>
              )}
            </div>

            {isAdmin && (
              <div className="admin-controls">
                <label>
                  Status
                  <select
                    value={ticket.status}
                    onChange={(e) => updateStatus(e.target.value as Status)}
                  >
                    {statuses.map((value) => (
                      <option key={value} value={value}>
                        {label(value)}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Priority
                  <select
                    value={ticket.priority}
                    onChange={(e) =>
                      updatePriority(e.target.value as Priority)
                    }
                  >
                    {priorities.map((value) => (
                      <option key={value} value={value}>
                        {label(value)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </div>

          <section className="card comments-card">
            <h2>
              <MessageSquare size={16} strokeWidth={1.75} />
              <span>Conversation</span>
              <span className="count">{comments.length}</span>
            </h2>

            <div className="comment-list">
              {comments.map((item) => (
                <article className="comment" key={item.id}>
                  <div className="comment-heading">
                    <strong>{item.author.name}</strong>
                    <span className="badge badge-neutral">{label(item.author.role)}</span>
                    <time>{new Date(item.createdAt).toLocaleString()}</time>
                  </div>
                  <p>{item.body}</p>
                </article>
              ))}

              {!comments.length && (
                <p className="muted">No comments have been posted yet.</p>
              )}
            </div>

            <form className="comment-form" onSubmit={addComment}>
              <label htmlFor="comment">Reply</label>
              <textarea
                id="comment"
                required
                maxLength={2000}
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Write a clear response or status update…"
              />
              <div>
                <button className="button">Send reply</button>
              </div>
            </form>
          </section>
        </div>

        <aside className="card activity-card">
          <h2>Activity log</h2>
          <div className="timeline">
            {activity.map((item) => (
              <div className="timeline-item" key={item.id}>
                <span className="timeline-dot" />
                <div>
                  <strong>{item.message}</strong>
                  <p>{item.actor.name}</p>
                  <time>{new Date(item.createdAt).toLocaleString()}</time>
                </div>
              </div>
            ))}

            {!activity.length && <p className="muted">No activity recorded.</p>}
          </div>
        </aside>
      </div>

      {error && <p className="notice notice-error">{error}</p>}
    </section>
  );
}

function AuthForm({ mode }: { mode: "login" | "register" }) {
  const { login, register, googleLogin } = useAuth();
  const navigate = useNavigate();

  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      if (mode === "login") await login(email, password);
      else await register(name, email, password);
      navigate("/");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function googleSuccess(credential?: string) {
    if (!credential) return setError("Google did not return a credential.");

    try {
      await googleLogin(credential);
      navigate("/");
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <main className="auth-page">
      <motion.section
        className="auth-card card"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        <Link to="/" className="brand auth-brand">
          <span className="brand-mark">
            <LifeBuoy size={16} strokeWidth={2} />
          </span>
          <span>SupportFlow</span>
        </Link>

        <p className="eyebrow">{mode === "login" ? "Welcome back" : "Get started"}</p>
        <h1>{mode === "login" ? "Sign in to your account" : "Create an account"}</h1>
        <p className="muted">
          {mode === "login"
            ? "Manage your requests and review updates."
            : "Submit support requests and track them to resolution."}
        </p>

        <form className="form-stack" onSubmit={submit}>
          {mode === "register" && (
            <label>
              Full name
              <input
                required
                minLength={2}
                maxLength={80}
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          )}

          <label>
            Email address
            <input
              required
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>

          <label>
            Password
            <input
              required
              type="password"
              minLength={mode === "register" ? 12 : 1}
              maxLength={128}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>

          {mode === "login" && (
            <Link className="align-right" to="/forgot-password">
              Forgot password?
            </Link>
          )}

          {error && <p className="notice notice-error">{error}</p>}

          <button className="button button-full" disabled={busy}>
            {busy ? "Signing in…" : mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>

        {import.meta.env.VITE_GOOGLE_CLIENT_ID && (
          <>
            <div className="divider">
              <span>or continue with</span>
            </div>
            <div className="google-button">
              <GoogleLogin
                onSuccess={(result) => void googleSuccess(result.credential)}
                onError={() => setError("Google sign-in failed. Please try again.")}
              />
            </div>
          </>
        )}

        <p className="auth-footer">
          {mode === "login" ? "New to SupportFlow?" : "Already have an account?"}{" "}
          <Link
            className="text-link"
            to={mode === "login" ? "/register" : "/login"}
          >
            {mode === "login" ? "Create an account" : "Sign in"}
          </Link>
        </p>
      </motion.section>
    </main>
  );
}

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");

    try {
      const { data } = await api.post("/auth/forgot-password", { email });
      setMessage(data.message);
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <AuthPanel title="Reset your password">
      <p className="muted">
        Enter your account email to receive a password reset link.
      </p>

      <form className="form-stack" onSubmit={submit}>
        <label>
          Email address
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>

        {message && <p className="notice notice-success">{message}</p>}
        {error && <p className="notice notice-error">{error}</p>}

        <button className="button">Send reset link</button>
      </form>

      <p className="auth-footer">
        <Link className="text-link" to="/login">
          Back to sign in
        </Link>
      </p>
    </AuthPanel>
  );
}

function ResetPassword() {
  const navigate = useNavigate();
  const [token] = useState(
    () =>
      new URLSearchParams(window.location.hash.slice(1)).get("token") ?? ""
  );
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");

    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    try {
      await api.post("/auth/reset-password", { token, password });
      setMessage("Password reset successfully. You can now sign in.");
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <AuthPanel title="Set new password">
      {!token && <p className="notice notice-error">Reset token is missing.</p>}

      <form className="form-stack" onSubmit={submit}>
        <label>
          New password
          <input
            required
            minLength={12}
            maxLength={128}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        <label>
          Confirm password
          <input
            required
            minLength={12}
            maxLength={128}
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </label>

        {message && <p className="notice notice-success">{message}</p>}
        {error && <p className="notice notice-error">{error}</p>}

        {message ? (
          <button
            type="button"
            className="button"
            onClick={() => navigate("/login")}
          >
            Go to sign in
          </button>
        ) : (
          <button className="button" disabled={!token}>
            Reset password
          </button>
        )}
      </form>
    </AuthPanel>
  );
}

function AuthPanel({
  title,
  children
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <main className="auth-page">
      <motion.section
        className="auth-card card"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <Link to="/login" className="brand auth-brand">
          <span className="brand-mark">
            <LifeBuoy size={16} strokeWidth={2} />
          </span>
          <span>SupportFlow</span>
        </Link>
        <h1>{title}</h1>
        {children}
      </motion.section>
    </main>
  );
}

function label(value: string) {
  return value.replaceAll("_", " ");
}

export default App;
