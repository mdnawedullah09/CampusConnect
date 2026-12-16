import { useEffect, useState } from "react";
import {
  CalendarDays,
  MapPin,
  Users,
  Plus,
  LogOut,
  Search,
  Ticket,
  LayoutDashboard,
  X,
  RefreshCw
} from "lucide-react";
import "./App.css";

const API = "https://campusconnect-backend-byyb.onrender.com/api";

function App() {
  const [token, setToken] = useState(localStorage.getItem("token") || "");
  const [user, setUser] = useState(
    JSON.parse(localStorage.getItem("user") || "null")
  );

  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({
    name: "",
    email: "",
    password: ""
  });

  const [events, setEvents] = useState([]);
  const [myRegistrations, setMyRegistrations] = useState([]);
  const [attendees, setAttendees] = useState([]);
  const [selectedEvent, setSelectedEvent] = useState(null);

  const [activeTab, setActiveTab] = useState("events");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [eventForm, setEventForm] = useState({
    title: "",
    description: "",
    category: "Technology",
    venue: "",
    date: "",
    registrationDeadline: "",
    maxCapacity: 100
  });

  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`
  };

  const showMessage = (text) => {
    setMessage(text);
    setError("");
    setTimeout(() => setMessage(""), 3500);
  };

  const showError = (text) => {
    setError(text);
    setMessage("");
    setTimeout(() => setError(""), 4500);
  };

  const request = async (url, options = {}) => {
    const response = await fetch(`${API}${url}`, {
      ...options,
      headers: {
        ...headers,
        ...(options.headers || {})
      }
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Something went wrong");
    }

    return data;
  };

  const loadEvents = async () => {
    try {
      const data = await request("/events");
      setEvents(data.events || []);
    } catch (err) {
      showError(err.message);
    }
  };

  const loadMyRegistrations = async () => {
    try {
      const data = await request("/registrations/my");
      setMyRegistrations(data.registrations || []);
    } catch (err) {
      showError(err.message);
    }
  };

  useEffect(() => {
    if (token && user) {
      loadEvents();
      if (user.role === "student") {
        loadMyRegistrations();
      }
    }
  }, [token, user]);

  const handleAuth = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const endpoint =
        authMode === "login" ? "/auth/login" : "/auth/register";

      const data = await request(endpoint, {
        method: "POST",
        headers: {},
        body: JSON.stringify(authForm)
      });

      if (authMode === "register") {
        showMessage("Account created! Please login.");
        setAuthMode("login");
        setAuthForm({ name: "", email: authForm.email, password: "" });
      } else {
        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(data.user));
        setToken(data.token);
        setUser(data.user);
        showMessage("Login successful!");
      }
    } catch (err) {
      showError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken("");
    setUser(null);
    setEvents([]);
    setMyRegistrations([]);
    setActiveTab("events");
  };

  const registerForEvent = async (eventId) => {
    try {
      const data = await request(`/registrations/${eventId}/register`, {
        method: "POST"
      });
      showMessage(data.message || "Event registration successful!");
      loadEvents();
      loadMyRegistrations();
    } catch (err) {
      showError(err.message);
    }
  };

  const cancelRegistration = async (registrationId) => {
    if (!window.confirm("Are you sure you want to cancel this registration?")) {
      return;
    }

    try {
      const data = await request(`/registrations/${registrationId}`, {
        method: "DELETE"
      });
      showMessage(data.message || "Registration cancelled.");
      loadMyRegistrations();
      loadEvents();
    } catch (err) {
      showError(err.message);
    }
  };

  const createEvent = async (e) => {
    e.preventDefault();

    try {
      const data = await request("/events", {
        method: "POST",
        body: JSON.stringify({
          ...eventForm,
          maxCapacity: Number(eventForm.maxCapacity)
        })
      });

      showMessage(data.message || "Event created successfully!");
      setEventForm({
        title: "",
        description: "",
        category: "Technology",
        venue: "",
        date: "",
        registrationDeadline: "",
        maxCapacity: 100
      });
      loadEvents();
      setActiveTab("events");
    } catch (err) {
      showError(err.message);
    }
  };

  const loadAttendees = async (event) => {
    try {
      const data = await request(
        `/registrations/event/${event._id}/attendees`
      );
      setSelectedEvent(event);
      setAttendees(data.registrations || []);
      setActiveTab("attendees");
    } catch (err) {
      showError(err.message);
    }
  };

  const filteredEvents = events.filter((event) => {
    const value = search.toLowerCase();
    return (
      event.title?.toLowerCase().includes(value) ||
      event.category?.toLowerCase().includes(value) ||
      event.venue?.toLowerCase().includes(value)
    );
  });

  const formatDate = (date) =>
    new Date(date).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short"
    });

  if (!token || !user) {
    return (
      <div className="auth-page">
        <div className="auth-brand">
          <div className="brand-icon">C</div>
          <span>CampusConnect</span>
        </div>

        <div className="auth-card">
          <div className="auth-heading">
            <span className="eyebrow">YOUR CAMPUS. YOUR COMMUNITY.</span>
            <h1>{authMode === "login" ? "Welcome back!" : "Create account"}</h1>
            <p>
              {authMode === "login"
                ? "Sign in to discover and manage campus events."
                : "Join your campus community today."}
            </p>
          </div>

          <form onSubmit={handleAuth}>
            {authMode === "register" && (
              <label>
                Full name
                <input
                  required
                  placeholder="Enter your name"
                  value={authForm.name}
                  onChange={(e) =>
                    setAuthForm({ ...authForm, name: e.target.value })
                  }
                />
              </label>
            )}

            <label>
              Email address
              <input
                required
                type="email"
                placeholder="you@example.com"
                value={authForm.email}
                onChange={(e) =>
                  setAuthForm({ ...authForm, email: e.target.value })
                }
              />
            </label>

            <label>
              Password
              <input
                required
                type="password"
                placeholder="Enter your password"
                value={authForm.password}
                onChange={(e) =>
                  setAuthForm({ ...authForm, password: e.target.value })
                }
              />
            </label>

            <button className="primary-btn full-btn" disabled={loading}>
              {loading
                ? "Please wait..."
                : authMode === "login"
                  ? "Sign in"
                  : "Create account"}
            </button>
          </form>

          <p className="switch-auth">
            {authMode === "login"
              ? "Don't have an account?"
              : "Already have an account?"}
            <button
              onClick={() =>
                setAuthMode(authMode === "login" ? "register" : "login")
              }
            >
              {authMode === "login" ? "Create one" : "Sign in"}
            </button>
          </p>

          {message && <div className="toast success">{message}</div>}
          {error && <div className="toast danger">{error}</div>}
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-icon">C</div>
          <span>CampusConnect</span>
        </div>

        <div className="side-label">WORKSPACE</div>

        <button
          className={`nav-item ${activeTab === "events" ? "active" : ""}`}
          onClick={() => setActiveTab("events")}
        >
          <LayoutDashboard size={19} /> Explore Events
        </button>

        {user.role === "student" && (
          <button
            className={`nav-item ${activeTab === "my-events" ? "active" : ""}`}
            onClick={() => {
              setActiveTab("my-events");
              loadMyRegistrations();
            }}
          >
            <Ticket size={19} /> My Registrations
          </button>
        )}

        {(user.role === "organizer" || user.role === "admin") && (
          <button
            className={`nav-item ${activeTab === "create" ? "active" : ""}`}
            onClick={() => setActiveTab("create")}
          >
            <Plus size={19} /> Create Event
          </button>
        )}

        <div className="sidebar-bottom">
          <div className="profile-card">
            <div className="avatar">
              {user.name?.charAt(0).toUpperCase()}
            </div>
            <div className="profile-info">
              <strong>{user.name}</strong>
              <span>{user.role}</span>
            </div>
          </div>
          <button className="logout-btn" onClick={logout}>
            <LogOut size={18} /> Sign out
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <span className="eyebrow">CAMPUS EVENT MANAGEMENT</span>
            <h2>
              {activeTab === "events" && "Explore Events"}
              {activeTab === "my-events" && "My Registrations"}
              {activeTab === "create" && "Create an Event"}
              {activeTab === "attendees" && "Event Attendees"}
            </h2>
          </div>
          <div className="top-user">
            <span className="online-dot"></span>
            {user.name}
          </div>
        </header>

        {message && <div className="toast success">{message}</div>}
        {error && <div className="toast danger">{error}</div>}

        {activeTab === "events" && (
          <>
            <section className="welcome-banner">
              <div>
                <span className="banner-tag">DISCOVER • PARTICIPATE • CONNECT</span>
                <h1>Make campus life<br />more memorable.</h1>
                <p>Find events, meet people, and be part of something exciting.</p>
              </div>
              <div className="banner-art">
                <CalendarDays size={90} strokeWidth={1.2} />
              </div>
            </section>

            <div className="section-heading">
              <div>
                <h3>Upcoming campus events</h3>
                <p>Discover what's happening around your campus.</p>
              </div>
              <button className="refresh-btn" onClick={loadEvents}>
                <RefreshCw size={16} /> Refresh
              </button>
            </div>

            <div className="search-box">
              <Search size={19} />
              <input
                placeholder="Search by event, category or venue..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="event-grid">
              {filteredEvents.map((event) => (
                <article className="event-card" key={event._id}>
                  <div className="event-card-top">
                    <span className="category-pill">{event.category}</span>
                    <span className="status-pill">{event.status}</span>
                  </div>
                  <h3>{event.title}</h3>
                  <p className="event-description">{event.description}</p>

                  <div className="event-meta">
                    <span><CalendarDays size={16} /> {formatDate(event.date)}</span>
                    <span><MapPin size={16} /> {event.venue}</span>
                    <span>
                      <Users size={16} />
                      {event.registeredCount || 0} / {event.maxCapacity} registered
                    </span>
                  </div>

                  <div className="event-card-footer">
                    <span className="organizer-name">
                      By {event.organizer?.name || "Campus Organizer"}
                    </span>
                    {user.role === "student" && (
                      <button
                        className="primary-btn small-btn"
                        disabled={
                          event.status !== "upcoming" ||
                          new Date(event.date) <= new Date() ||
                          (event.registeredCount || 0) >= event.maxCapacity
                        }
                        onClick={() => registerForEvent(event._id)}
                      >
                        Register
                      </button>
                    )}
                    {(user.role === "organizer" || user.role === "admin") && (
                      <button
                        className="outline-btn small-btn"
                        onClick={() => loadAttendees(event)}
                      >
                        View attendees
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>

            {filteredEvents.length === 0 && (
              <div className="empty-state">
                <CalendarDays size={36} />
                <h3>No events found</h3>
                <p>Try another search or check back later.</p>
              </div>
            )}
          </>
        )}

        {activeTab === "my-events" && (
          <section>
            <div className="section-heading">
              <div>
                <h3>Your event registrations</h3>
                <p>All the events you have booked.</p>
              </div>
              <button className="refresh-btn" onClick={loadMyRegistrations}>
                <RefreshCw size={16} /> Refresh
              </button>
            </div>

            <div className="event-grid">
              {myRegistrations.map((registration) => (
                <article className="event-card" key={registration._id}>
                  <div className="event-card-top">
                    <span className="category-pill">
                      {registration.event?.category}
                    </span>
                    <span className="status-pill">{registration.status}</span>
                  </div>
                  <h3>{registration.event?.title || "Event unavailable"}</h3>
                  <p className="event-description">
                    {registration.event?.description}
                  </p>
                  {registration.event && (
                    <div className="event-meta">
                      <span><CalendarDays size={16} /> {formatDate(registration.event.date)}</span>
                      <span><MapPin size={16} /> {registration.event.venue}</span>
                    </div>
                  )}
                  <div className="event-card-footer">
                    <span className="organizer-name">Confirmed registration</span>
                    <button
                      className="danger-btn small-btn"
                      onClick={() => cancelRegistration(registration._id)}
                    >
                      Cancel
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {myRegistrations.length === 0 && (
              <div className="empty-state">
                <Ticket size={36} />
                <h3>No registrations yet</h3>
                <p>Explore events and register for one to see it here.</p>
                <button className="primary-btn" onClick={() => setActiveTab("events")}>
                  Explore events
                </button>
              </div>
            )}
          </section>
        )}

        {activeTab === "create" && (
          <section className="form-panel">
            <div className="section-heading">
              <div>
                <h3>Event information</h3>
                <p>Fill in the details to publish a campus event.</p>
              </div>
            </div>

            <form className="event-form" onSubmit={createEvent}>
              <label>
                Event title
                <input
                  required
                  placeholder="e.g. Annual Tech Fest"
                  value={eventForm.title}
                  onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                />
              </label>

              <label>
                Description
                <textarea
                  required
                  rows="4"
                  placeholder="Tell students about this event..."
                  value={eventForm.description}
                  onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                />
              </label>

              <div className="form-row">
                <label>
                  Category
                  <select
                    value={eventForm.category}
                    onChange={(e) => setEventForm({ ...eventForm, category: e.target.value })}
                  >
                    <option>Technology</option>
                    <option>Cultural</option>
                    <option>Sports</option>
                    <option>Workshop</option>
                    <option>Academic</option>
                    <option>Other</option>
                  </select>
                </label>
                <label>
                  Venue
                  <input
                    required
                    placeholder="Event venue"
                    value={eventForm.venue}
                    onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                  />
                </label>
              </div>

              <div className="form-row">
                <label>
                  Event date and time
                  <input
                    required
                    type="datetime-local"
                    value={eventForm.date}
                    onChange={(e) => setEventForm({ ...eventForm, date: e.target.value })}
                  />
                </label>
                <label>
                  Registration deadline
                  <input
                    required
                    type="datetime-local"
                    value={eventForm.registrationDeadline}
                    onChange={(e) => setEventForm({ ...eventForm, registrationDeadline: e.target.value })}
                  />
                </label>
              </div>

              <label>
                Maximum capacity
                <input
                  required
                  type="number"
                  min="1"
                  value={eventForm.maxCapacity}
                  onChange={(e) => setEventForm({ ...eventForm, maxCapacity: e.target.value })}
                />
              </label>

              <button className="primary-btn create-btn">
                <Plus size={18} /> Publish Event
              </button>
            </form>
          </section>
        )}

        {activeTab === "attendees" && (
          <section>
            <div className="section-heading">
              <div>
                <h3>{selectedEvent?.title}</h3>
                <p>Students registered for this event.</p>
              </div>
              <button className="refresh-btn" onClick={() => loadAttendees(selectedEvent)}>
                <RefreshCw size={16} /> Refresh
              </button>
            </div>

            <div className="attendee-summary">
              <div>
                <span>Total registrations</span>
                <strong>{attendees.length}</strong>
              </div>
              <div>
                <span>Event capacity</span>
                <strong>{selectedEvent?.maxCapacity}</strong>
              </div>
              <div>
                <span>Available seats</span>
                <strong>
                  {Math.max(0, (selectedEvent?.maxCapacity || 0) - attendees.length)}
                </strong>
              </div>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Email</th>
                    <th>Registration status</th>
                  </tr>
                </thead>
                <tbody>
                  {attendees.map((item) => (
                    <tr key={item._id}>
                      <td>{item.student?.name}</td>
                      <td>{item.student?.email}</td>
                      <td><span className="status-pill">{item.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {attendees.length === 0 && (
                <div className="empty-table">No students registered yet.</div>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default App;