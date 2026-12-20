import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  useCallback,
} from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Link,
  Navigate,
  Outlet,
  useNavigate,
  useLocation,
} from "react-router-dom";
import {
  Menu,
  X,
  Newspaper,
  ShieldCheck,
  Users,
  Camera,
  Mail,
  Phone,
  MapPin,
  ChevronDown,
  Check,
  LoaderCircle,
  LogOut,
  LayoutDashboard,
  FileText,
  Settings as SettingsIcon,
  Search,
  Plus,
  ExternalLink,
  Download,
  Upload,
  Eye,
  Clock,
  CircleCheck,
  AlertCircle,
  Radio,
  Megaphone,
  BriefcaseBusiness,
  Printer,
  LockKeyhole,
  Globe,
  Heart,
  Send,
  BookOpen,
  Trash2,
  RefreshCw,
  ClipboardList,
} from "lucide-react";
import { api, setCsrf } from "./api";
import "./styles.css";

const defaultSettings = {
  name: "Seithi Thoon",
  registrationNumber: "TNTAM/26/A4282",
  officeLocation:
    "No.25, Anandha Vinayagar Koil Street, SKS Nagar, Kurinjipadi, Cuddalore, Tamil Nadu – 607302",
  logoUrl: "/brand-logo.jpg",
  roles: [],
  bloodGroups: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "Unknown"],
  social: {},
};
const SiteContext = createContext(),
  AuthContext = createContext();
const useSite = () => useContext(SiteContext),
  useAuth = () => useContext(AuthContext);
const date = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";
export function useResource(path) {
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [version, setVersion] = useState(0);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    api(path)
      .then((d) => {
        if (alive) setData(d);
      })
      .catch((e) => {
        if (alive) setError(e.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [path, version]);
  return { data, error, loading, reload: () => setVersion((v) => v + 1) };
}
function Notice({ children, success = false }) {
  return children ? (
    <div
      className={`notice ${success ? "success" : ""}`}
      role={success ? "status" : "alert"}
    >
      {success ? <CircleCheck size={19} /> : <AlertCircle size={19} />}
      <span>{children}</span>
    </div>
  ) : null;
}
function Loading() {
  return (
    <div className="loading" role="status">
      <LoaderCircle className="spin" size={24} /> Loading…
    </div>
  );
}
function Field({ label, children, hint, className = "", ...props }) {
  return (
    <label className={`field ${className}`}>
      <span>
        {label}
        {props.required && <b aria-hidden="true"> *</b>}
      </span>
      {children || <input {...props} />} {hint && <small>{hint}</small>}
    </label>
  );
}
function Select({
  label,
  options,
  placeholder = "Select an option",
  ...props
}) {
  return (
    <Field label={label} required={props.required}>
      <span className="select-wrap">
        <select {...props}>
          <option value="">{placeholder}</option>
          {options.map((o) => (
            <option key={o.value || o} value={o.value || o}>
              {o.label || o}
            </option>
          ))}
        </select>
        <ChevronDown size={16} />
      </span>
    </Field>
  );
}
function Button({ busy, children, className = "", ...props }) {
  return (
    <button
      className={`button ${className}`}
      disabled={busy || props.disabled}
      {...props}
    >
      {busy && <LoaderCircle size={17} className="spin" />}
      {children}
    </button>
  );
}
function Badge({ value }) {
  return <span className={`badge ${value}`}>{value}</span>;
}
function Empty({ icon: Icon = Newspaper, title, children }) {
  return (
    <div className="empty">
      <Icon size={34} strokeWidth={1.4} />
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  );
}
function ResourceState({ resource, children }) {
  if (resource.loading) return <Loading />;
  if (resource.error)
    return (
      <>
        <Notice>{resource.error}</Notice>
        <Button className="secondary" onClick={resource.reload}>
          Try again
        </Button>
      </>
    );
  return children;
}
const seoPages = {
  "/": {
    title: "Seithi Thoon | Tamil News, Press & Media",
    description:
      "Seithi Thoon is an independent Tamil press and media publication reporting meaningful stories from Tamil Nadu, India and the world.",
  },
  "/about": {
    title: "About Seithi Thoon | Independent Tamil Journalism",
    description:
      "Meet Seithi Thoon, a people-first Tamil press and media publication committed to responsible, community-rooted journalism.",
  },
  "/join": {
    title: "Join Seithi Thoon | Careers and Advertising",
    description:
      "Build a career in Tamil journalism with Seithi Thoon or learn about upcoming advertising opportunities.",
  },
  "/join/careers": {
    title: "Journalism Careers | Join Seithi Thoon",
    description:
      "Apply for currently available press and media roles at Seithi Thoon.",
  },
  "/contact": {
    title: "Contact Seithi Thoon Press & Media",
    description:
      "Contact the Seithi Thoon newsroom and publication office in Cuddalore, Tamil Nadu.",
  },
  "/subscribe": {
    title: "Subscribe to Seithi Thoon Magazine",
    description:
      "Request a monthly or yearly Seithi Thoon magazine subscription and receive delivery details from our circulation team.",
  },
};
function Seo() {
  const location = useLocation(),
    page = seoPages[location.pathname] ||
      (location.pathname.startsWith("/news/")
        ? {
            title: "News | Seithi Thoon",
            description:
              "Read the latest reporting and perspectives from the Seithi Thoon newsroom.",
          }
        : null),
    privatePage = /^(\/admin|\/member|\/login|\/set-password|\/forgot-password|\/change-password|\/verify)/.test(
      location.pathname,
    );
  useEffect(() => {
    const title = page?.title || "Seithi Thoon | Tamil Press & Media",
      description =
        page?.description ||
        "Independent Tamil journalism, news and community stories from Seithi Thoon.";
    document.title = title;
    const setMeta = (selector, attribute, value) => {
      let element = document.head.querySelector(selector);
      if (!element) {
        element = document.createElement("meta");
        const [key, name] = attribute;
        element.setAttribute(key, name);
        document.head.appendChild(element);
      }
      element.setAttribute("content", value);
    };
    setMeta('meta[name="description"]', ["name", "description"], description);
    setMeta('meta[name="robots"]', ["name", "robots"], privatePage || !page ? "noindex, nofollow" : "index, follow, max-image-preview:large");
    setMeta('meta[property="og:title"]', ["property", "og:title"], title);
    setMeta('meta[property="og:description"]', ["property", "og:description"], description);
    setMeta('meta[property="og:type"]', ["property", "og:type"], location.pathname.startsWith("/news/") ? "article" : "website");
    setMeta('meta[property="og:url"]', ["property", "og:url"], window.location.href.split("#")[0]);
    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = `${window.location.origin}${location.pathname}`;
  }, [location.pathname, page?.title, page?.description, privatePage]);
  return null;
}

function Providers({ children }) {
  const sessionIdleSeconds = 15 * 60;
  const settingsResource = useResource("/public/settings");
  const [user, setUser] = useState(null),
    [ready, setReady] = useState(false),
    [sessionMessage, setSessionMessage] = useState(""),
    [remaining, setRemaining] = useState(sessionIdleSeconds);
  const lastActivity = useRef(Date.now()),
    lastSent = useRef(0);
  useEffect(() => {
    api("/auth/me", { passive: true, ignoreUnauthorized: true })
      .then(async (u) => {
        const csrf = await api("/auth/csrf", {
          passive: true,
          ignoreUnauthorized: true,
        });
        setCsrf(csrf.csrfToken);
        setUser(u);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);
  const logout = useCallback(async (expired = false) => {
    try {
      await api("/auth/logout", { method: "POST", passive: true });
    } catch {}
    setUser(null);
    setCsrf("");
    if (expired)
      setSessionMessage(
        "You were signed out after 15 minutes of inactivity. Please sign in again.",
      );
  }, []);
  useEffect(() => {
    const expired = () => {
      setUser(null);
      setCsrf("");
      setSessionMessage("Your session has expired. Please sign in again.");
    };
    window.addEventListener("session-expired", expired);
    return () => window.removeEventListener("session-expired", expired);
  }, []);
  useEffect(() => {
    if (!user) return;
    lastActivity.current = Date.now();
    lastSent.current = Date.now();
    const activity = () => {
      lastActivity.current = Date.now();
    };
    const events = [
      "pointerdown",
      "pointermove",
      "keydown",
      "scroll",
      "touchstart",
    ];
    events.forEach((e) =>
      window.addEventListener(e, activity, { passive: true }),
    );
    const interval = setInterval(() => {
      const now = Date.now(),
        left = Math.max(
          0,
          Math.ceil(
            (sessionIdleSeconds * 1000 - (now - lastActivity.current)) / 1000,
          ),
        );
      setRemaining(left);
      if (!left) {
        logout(true);
        return;
      }
      if (
        now - lastSent.current >= 25000 &&
        lastActivity.current > lastSent.current &&
        document.visibilityState === "visible"
      ) {
        lastSent.current = now;
        api("/auth/activity", { method: "POST" }).catch(() => {});
      }
    }, 1000);
    return () => {
      clearInterval(interval);
      events.forEach((e) => window.removeEventListener(e, activity));
    };
  }, [user?.id, logout]);
  const login = async (values) => {
    const result = await api("/auth/login", { method: "POST", body: values });
    setCsrf(result.csrfToken);
    setUser(result.user);
    setSessionMessage("");
    return result.user;
  };
  return (
    <SiteContext.Provider
      value={{
        settings: { ...defaultSettings, ...settingsResource.data },
        refreshSettings: settingsResource.reload,
        settingsError: settingsResource.error,
      }}
    >
      <AuthContext.Provider
        value={{ user, setUser, ready, login, logout, sessionMessage }}
      >
        {children}
        {user && remaining < 30 && (
          <div className="session-warning" role="alert">
            <Clock size={18} /> Session ends in {remaining}s. Interact with the
            page to stay signed in.
          </div>
        )}
      </AuthContext.Provider>
    </SiteContext.Provider>
  );
}
function Brand({ compact = false }) {
  const { settings } = useSite();
  return (
    <Link
      to="/"
      className={`brand ${compact ? "compact" : ""}`}
      aria-label="Seithi Thoon home"
    >
      <img src={settings.logoUrl} alt="Seithi Thoon emblem" />
      <span>
        <strong lang="ta">செய்தித்தூண்</strong>
        <small>
          SEITHI THOON<span className="brand-divider"> / </span>PRESS & MEDIA
        </small>
      </span>
    </Link>
  );
}
function PublicLayout() {
  const { settings } = useSite(),
    { user } = useAuth(),
    [open, setOpen] = useState(false),
    location = useLocation();
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);
  return (
    <>
      <Seo />
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div className="topbar">
        <div className="container">
          <span>
            <Radio size={13} /> Independent voices. Meaningful stories.
          </span>
          <span>தமிழின் குரல் · மக்களின் தூண்</span>
        </div>
      </div>
      <header className="site-header">
        <div className="container header-inner">
          <Brand />
          <button
            className="icon-button mobile-menu"
            aria-label={open ? "Close navigation" : "Open navigation"}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
          <nav className={open ? "open" : ""} aria-label="Main navigation">
            <NavLink to="/" end>
              Home
            </NavLink>
            <NavLink to="/about">About us</NavLink>
            <NavLink to="/join">Join us</NavLink>
            <NavLink to="/contact">Contact us</NavLink>
            <NavLink to="/subscribe" className="subscribe-nav">
              Subscribe now
            </NavLink>
            <Link
              to={
                user ? (user.role === "admin" ? "/admin" : "/member") : "/login"
              }
              className="nav-login"
            >
              <LockKeyhole size={15} />
              {user ? "My account" : "Member login"}
            </Link>
          </nav>
        </div>
      </header>
      <main id="main">
        <Outlet />
      </main>
      <footer>
        <div className="container footer-grid">
          <div>
            <Brand />
            <p>
              A platform for the stories that matter.
              <br />
              Rooted in Tamil. Connected to the world.
            </p>
            <span className="registration">
              PRGI REG. NO. {settings.registrationNumber}
            </span>
          </div>
          <div>
            <h4>Explore</h4>
            <Link to="/about">Our story</Link>
            <Link to="/join/careers">Careers</Link>
            <Link to="/join/advertise">Advertise with us</Link>
            <Link to="/contact">Contact the newsroom</Link>
            <Link to="/subscribe">Subscribe to the magazine</Link>
          </div>
          <div>
            <h4>Find us</h4>
            <p>{settings.officeLocation}</p>
            {settings.email && (
              <a href={`mailto:${settings.email}`}>{settings.email}</a>
            )}
          </div>
          <div>
            <h4>Stay connected</h4>
            {Object.entries(settings.social || {})
              .filter(([, url]) => url)
              .map(([name, url]) => (
                <a key={name} href={url} target="_blank" rel="noreferrer">
                  {name}
                  <ExternalLink size={13} />
                </a>
              ))}
            {!Object.values(settings.social || {}).some(Boolean) && (
              <p>Our social channels will be announced here.</p>
            )}
          </div>
        </div>
        <div className="container footer-bottom">
          <span>
            © {new Date().getFullYear()} {settings.name}. All rights reserved.
          </span>
          <div>
            <Link to="/privacy">Privacy & data</Link>
            <Link to="/login">Press member portal</Link>
          </div>
        </div>
      </footer>
    </>
  );
}
function Home() {
  const team = useResource("/public/team"),
    [category, setCategory] = useState(""),
    [page, setPage] = useState(1),
    news = useResource(
      `/public/news?${new URLSearchParams({ page, ...(category ? { category } : {}) })}`,
    );
  const { settings } = useSite();
  return (
    <>
      <section className="hero container">
        <div className="hero-copy">
          <div className="eyebrow">
            <span /> THE PEOPLE’S VOICE
          </div>
          <h1>
            Stories that matter.
            <br />A voice that <em>stands.</em>
          </h1>
          <p>
            Grounded in our communities. Guided by the truth.
            <br className="desktop" /> Bringing Tamil voices and meaningful
            journalism to the forefront.
          </p>
          <div className="hero-actions">
            <a className="button" href="#newsroom">
              <BookOpen size={18} />
              Explore the newsroom
            </a>
            <Link className="text-link" to="/about">
              Meet Seithi Thoon <ExternalLink size={15} />
            </Link>
            <Link className="button secondary" to="/subscribe">
              Subscribe now
            </Link>
          </div>
          <div className="hero-footnote">
            <ShieldCheck size={22} />
            <div>
              <strong>Journalism with purpose</strong>
              <span>Print heritage. A new digital chapter.</span>
            </div>
          </div>
        </div>
        <div className="hero-art">
          <div className="art-top">
            <span>SEITHI THOON</span>
            <span>PRESS & MEDIA</span>
          </div>
          <div className="art-statement">
            A PEOPLE.
            <br />A VOICE.
            <br />
            <i>A PILLAR.</i>
          </div>
          <div className="paper-stack">
            <div className="paper-back" />
            <div className="paper">
              <div className="paper-masthead">
                <img src={settings.logoUrl} alt="" />
                <span lang="ta">செய்தித்தூண்</span>
              </div>
              <div className="paper-rule">THE VOICE OF OUR COMMUNITIES</div>
              <h2>
                The story
                <br />
                starts with us.
              </h2>
              <div className="paper-columns">
                <p>
                  Listening closely.
                  <br />
                  Reporting responsibly.
                  <br />
                  Standing for people.
                </p>
                <div>
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
              </div>
              <div className="paper-redline" />
            </div>
          </div>
          <div className="art-bottom">
            <span>ROOTED IN TAMIL.</span>
            <Globe size={17} />
            <span>OPEN TO THE WORLD.</span>
          </div>
        </div>
      </section>
      {team.data?.length > 0 && (
        <section className="container featured-team">
          <div>
            <span className="eyebrow">THE PEOPLE BEHIND THE PRESS</span>
            <h2>Meet our voices.</h2>
          </div>
          <div className="team-strip">
            {team.data.map((member, i) => (
              <article key={i}>
                <img src={member.photoUrl} alt={member.name} />
                <div>
                  <strong>{member.name}</strong>
                  <span>{member.designation}</span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
      <div className="values-strip">
        <div className="container">
          <span>
            <Newspaper />
            Independent journalism
          </span>
          <span>
            <Users />
            Community at our core
          </span>
          <span>
            <Globe />A wider perspective
          </span>
          <span lang="ta">உண்மையின் பக்கம். மக்களின் குரல்.</span>
        </div>
      </div>
      <section id="newsroom" className="container section newsroom">
        <div className="section-heading">
          <div>
            <div className="eyebrow">FROM OUR NEWSROOM</div>
            <h2>The stories. The perspectives.</h2>
          </div>
          <span className="section-note">In print & beyond</span>
        </div>
        <div className="category-tabs" role="group" aria-label="News category">
          {[
            "",
            "Tamil Nadu",
            "India",
            "World",
            "Culture",
            "Community",
            "Editorial",
          ].map((c) => (
            <button
              key={c}
              className={category === c ? "selected" : ""}
              onClick={() => {
                setCategory(c);
                setPage(1);
              }}
            >
              {c || "All stories"}
            </button>
          ))}
        </div>
        <ResourceState resource={news}>
          {news.data?.items.length ? (
            <div className="news-grid">
              {news.data.items.map((item, i) => (
                <Link
                  to={`/news/${item.id}`}
                  className={`news-card ${i === 0 ? "lead" : ""}`}
                  key={item.id}
                >
                  <div className="news-image">
                    <img src={item.coverUrl} alt="" />
                    <span>
                      {item.format === "pdf"
                        ? "E-PAPER"
                        : item.format === "docx"
                          ? "ARTICLE"
                          : "STORY"}
                    </span>
                  </div>
                  <div className="news-copy">
                    <div className="eyebrow">
                      {item.category}{" "}
                      <span className="news-date">
                        {date(item.publishedAt)}
                      </span>
                    </div>
                    <h3>{item.title}</h3>
                    <p>{item.excerpt}</p>
                    <span className="read-link">
                      Read story <BookOpen size={16} />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="news-empty">
              <div className="edition-symbol">
                <Newspaper size={46} strokeWidth={1} />
                <span>THE NEXT CHAPTER</span>
              </div>
              <div>
                <div className="eyebrow">OUR DIGITAL NEWSROOM</div>
                <h3>Good stories are worth the wait.</h3>
                <p>
                  {category
                    ? `There are no published ${category.toLowerCase()} stories yet.`
                    : "Our first digital stories are on their way. This is where you’ll find our reporting, features, and magazine editions."}
                </p>
                <Link className="text-link" to="/contact">
                  Have a story to share? <Mail size={16} />
                </Link>
              </div>
            </div>
          )}
        </ResourceState>
        <Pagination
          page={page}
          total={news.data?.total || 0}
          onChange={setPage}
        />
      </section>
      <section className="mission-section">
        <div className="container mission-grid">
          <div>
            <span className="eyebrow">MORE THAN A PUBLICATION</span>
            <h2>
              Rooted in our people.
              <br />
              Ready for what’s next.
            </h2>
          </div>
          <div>
            <p>
              We’re building a space for considered reporting, local
              perspectives, and the stories that deserve to be heard. From the
              printed page to a growing digital newsroom, our focus remains the
              same: people.
            </p>
            <Link to="/about" className="text-link">
              Discover our purpose <ExternalLink size={15} />
            </Link>
          </div>
        </div>
      </section>
      <section className="container join-banner">
        <div>
          <span className="eyebrow">BUILD THE NEXT CHAPTER WITH US</span>
          <h2>Your perspective belongs here.</h2>
          <p>
            Report. Create. Connect. Find your place in our growing press team.
          </p>
        </div>
        <Link to="/join/careers" className="button">
          Explore careers <BriefcaseBusiness size={18} />
        </Link>
      </section>
    </>
  );
}
function PageIntro({ eyebrow, title, children }) {
  return (
    <div className="page-intro">
      <div className="container">
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{children}</p>
      </div>
    </div>
  );
}
function About() {
  const { settings } = useSite();
  return (
    <>
      <PageIntro
        eyebrow="THE STORY BEHIND THE NAME"
        title="A pillar for people’s voices."
      >
        Seithi means news. Thoon means pillar. Together, they express the
        purpose at the heart of our publication.
      </PageIntro>
      <section className="container section about-grid">
        <div className="about-seal">
          <img src={settings.logoUrl} alt="Seithi Thoon publication emblem" />
          <p lang="ta">உண்மையின் பக்கம். மக்களின் குரல்.</p>
        </div>
        <div>
          <div className="eyebrow">WHO WE ARE</div>
          <h2>
            From our communities,
            <br />
            for our communities.
          </h2>
          <p>
            Seithi Thoon is a Tamil press and media publication based in
            Kurinjipadi, Cuddalore. We are developing our digital presence to
            bring our publication and the people behind it closer to our
            readers.
          </p>
          <p>
            Our ambition is to make room for local stories, thoughtful
            perspectives, and responsible journalism across print and digital
            media.
          </p>
          <div className="registration-box">
            <ShieldCheck />
            <div>
              <strong>Publication registration</strong>
              <p>PRGI {settings.registrationNumber}</p>
              {settings.chiefEditor && (
                <p>Chief editor: {settings.chiefEditor}</p>
              )}
            </div>
          </div>
        </div>
      </section>
      <section className="container pillars">
        <article>
          <Newspaper />
          <h3>Editorial responsibility</h3>
          <p>
            We aim to report with care, give context, and make space for
            corrections.
          </p>
        </article>
        <article>
          <Users />
          <h3>Community connection</h3>
          <p>
            We start by listening to the people and places at the heart of a
            story.
          </p>
        </article>
        <article>
          <Globe />
          <h3>A growing perspective</h3>
          <p>
            We’re building a bridge between our print identity and new digital
            possibilities.
          </p>
        </article>
      </section>
    </>
  );
}
function Join() {
  return (
    <>
      <PageIntro
        eyebrow="BECOME PART OF THE STORY"
        title="There’s a place for you here."
      >
        Work with our newsroom or connect your brand with our readers.
      </PageIntro>
      <section className="container section join-options">
        <Link to="/join/careers">
          <div className="option-icon">
            <BriefcaseBusiness />
          </div>
          <span className="eyebrow">WORK WITH US</span>
          <h2>Build your career.</h2>
          <p>
            Bring your curiosity, craft, and perspective to the Seithi Thoon
            team.
          </p>
          <span className="button">Apply to join our team</span>
        </Link>
        <Link to="/join/advertise">
          <div className="option-icon">
            <Megaphone />
          </div>
          <span className="eyebrow">GROW WITH US</span>
          <h2>Advertise with us.</h2>
          <p>
            We’re preparing new ways for brands and businesses to reach our
            community.
          </p>
          <span className="button secondary">Coming soon</span>
        </Link>
      </section>
    </>
  );
}
function Advertise() {
  return (
    <>
      <PageIntro
        eyebrow="ADVERTISE WITH SEITHI THOON"
        title="Great connections take shape."
      >
        Our advertising opportunities are coming soon.
      </PageIntro>
      <section className="container section narrow">
        <Empty icon={Megaphone} title="A new space for your brand">
          We’re putting the finishing touches on our advertising offering.
          Contact the press office for enquiries.
        </Empty>
        <Link className="button centered" to="/contact">
          Contact us <Mail size={17} />
        </Link>
      </section>
    </>
  );
}
function ApplicationFields() {
  const { settings } = useSite();
  return (
    <div className="form-grid">
      <Field
        name="name"
        label="Full name"
        autoComplete="name"
        required
        maxLength={100}
      />
      <Field
        name="email"
        label="Email address"
        type="email"
        autoComplete="email"
        required
        maxLength={254}
      />
      <Field
        name="phone"
        label="Mobile number"
        type="tel"
        autoComplete="tel"
        required
        pattern="[+0-9\s\-]{10,18}"
      />
      <Field
        name="alternateMobile"
        label="Alternate mobile"
        type="tel"
        pattern="[+0-9\s\-]{10,18}"
      />
      <Select
        name="bloodGroup"
        label="Blood group"
        options={settings.bloodGroups}
        required
      />
      <Select
        name="desiredRole"
        label="Desired role"
        options={settings.roles}
        required
      />
      <Field
        name="address"
        label="Street address"
        autoComplete="street-address"
        required
        maxLength={500}
        className="full"
      />
      <Field
        name="city"
        label="City / town"
        autoComplete="address-level2"
        required
        maxLength={100}
      />
      <Field
        name="state"
        label="State"
        autoComplete="address-level1"
        required
        maxLength={100}
      />
      <Field
        name="pincode"
        label="PIN code"
        autoComplete="postal-code"
        inputMode="numeric"
        pattern="[0-9]{6}"
        required
        maxLength={6}
      />
      <label className="honeypot" aria-hidden="true">
        Website
        <input name="website" tabIndex={-1} autoComplete="off" />
      </label>
    </div>
  );
}
function Careers() {
  const { settings } = useSite(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    data.consent = data.consent === "on";
    try {
      const r = await api("/applications", { method: "POST", body: data });
      setMessage(r.message);
      window.scrollTo(0, 0);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageIntro
        eyebrow="CAREERS AT SEITHI THOON"
        title={
          message
            ? "Your next chapter starts here."
            : "Bring your voice to our team."
        }
      >
        {message
          ? "Thank you for taking the first step."
          : "Tell us a little about yourself and the role you’re interested in."}
      </PageIntro>
      <section className="container section application-layout">
        {message ? (
          <div className="panel application-success">
            <CircleCheck size={52} />
            <h2>Thank you for your interest.</h2>
            <p>{message}</p>
            <Link to="/" className="button">
              Back to home
            </Link>
          </div>
        ) : (
          <form className="panel" onSubmit={submit}>
            <div className="form-heading">
              <h2>Your application</h2>
              <p>Fields marked with * are required.</p>
            </div>
            {!settings.roles.length && (
              <Notice>
                Career applications are temporarily unavailable while roles are
                being updated.
              </Notice>
            )}
            <ApplicationFields />
            <label className="check-label">
              <input type="checkbox" name="consent" required />
              <span>
                I agree to the processing of my details for recruitment as
                described in the{" "}
                <Link to="/privacy" target="_blank">
                  privacy notice
                </Link>
                .
              </span>
            </label>
            <Notice>{error}</Notice>
            <Button busy={busy} disabled={!settings.roles.length} type="submit">
              Submit application <Send size={16} />
            </Button>
          </form>
        )}
        <aside className="application-aside">
          <span className="eyebrow">WHAT HAPPENS NEXT</span>
          <h2>
            A simple path
            <br />
            to joining us.
          </h2>
          <ol className="steps">
            <li>
              <Mail />
              <div>
                <strong>Application received</strong>
                <p>We’ll send a confirmation to your email.</p>
              </div>
            </li>
            <li>
              <Users />
              <div>
                <strong>A thoughtful review</strong>
                <p>Our team reviews your profile and desired role.</p>
              </div>
            </li>
            <li>
              <ShieldCheck />
              <div>
                <strong>Welcome aboard</strong>
                <p>
                  If approved, set your password and securely submit your
                  identity documents.
                </p>
              </div>
            </li>
          </ol>
          <div className="aside-note">
            <LockKeyhole size={19} />
            <p>
              No documents needed at this stage. Your application details stay
              private.
            </p>
          </div>
        </aside>
      </section>
    </>
  );
}
function Subscribe() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget),
      values = Object.fromEntries(form);
    try {
      const result = await api("/subscriptions", {
        method: "POST",
        body: values,
      });
      setMessage(result.message);
      event.currentTarget.reset();
    } catch (submissionError) {
      setError(submissionError.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageIntro eyebrow="DELIVERED TO YOUR DOOR" title="Subscribe to Seithi Thoon.">
        Share your delivery details and our circulation team will contact you
        about monthly and yearly magazine plans.
      </PageIntro>
      <section className="container section subscribe-layout">
        <form className="panel" onSubmit={submit}>
          <div className="form-heading">
            <h2>Subscription request</h2>
            <p>We will confirm availability, pricing, and delivery with you.</p>
          </div>
          <div className="form-grid">
            <Field label="Full name" name="name" autoComplete="name" required />
            <Field label="Email" name="email" type="email" autoComplete="email" required />
            <Field label="Phone number" name="phone" type="tel" autoComplete="tel" required />
            <Field label="Delivery address" className="full" required>
              <textarea name="address" rows="5" autoComplete="street-address" maxLength="500" required />
            </Field>
            <input className="honeypot" name="website" tabIndex="-1" autoComplete="off" aria-hidden="true" />
          </div>
          <Notice>{error}</Notice>
          <Notice success>{message}</Notice>
          <Button busy={busy} type="submit">
            Send subscription request <Send size={16} />
          </Button>
        </form>
        <aside className="subscription-note">
          <Newspaper size={38} />
          <span className="eyebrow">PRINT THAT STAYS WITH YOU</span>
          <h2>Stories worth keeping.</h2>
          <p>
            Receive thoughtfully reported stories and perspectives from our
            communities in the Seithi Thoon print magazine.
          </p>
          <div><ShieldCheck size={18} /> Your details are used only to respond to this request.</div>
        </aside>
      </section>
    </>
  );
}
function Contact() {
  const { settings: s } = useSite();
  return (
    <>
      <PageIntro
        eyebrow="LET’S START A CONVERSATION"
        title="Every story starts with a connection."
      >
        Have a story, a question, or a perspective to share? Get in touch with
        the Seithi Thoon press office.
      </PageIntro>
      <section className="container section contact-grid">
        <div className="panel">
          <span className="eyebrow">OUR REGISTERED OFFICE</span>
          <h2>Find us in Kurinjipadi.</h2>
          <div className="contact-line">
            <MapPin />
            <p>{s.officeLocation}</p>
          </div>
          {s.email && (
            <div className="contact-line">
              <Mail />
              <a href={`mailto:${s.email}`}>{s.email}</a>
            </div>
          )}
          {s.phone && (
            <div className="contact-line">
              <Phone />
              <a href={`tel:${s.phone}`}>{s.phone}</a>
            </div>
          )}
          {!s.email && !s.phone && (
            <p className="muted">
              Digital contact details will be added shortly. You can reach us at
              our registered office.
            </p>
          )}
          <a
            className="button secondary"
            target="_blank"
            rel="noreferrer"
            href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(s.officeLocation)}`}
          >
            View location <MapPin size={17} />
          </a>
        </div>
        <div className="contact-details">
          <div className="eyebrow">THE PUBLICATION</div>
          <h2>Seithi Thoon</h2>
          <dl>
            <dt>Registration number</dt>
            <dd>{s.registrationNumber}</dd>
            {s.chiefEditor && (
              <>
                <dt>Chief editor</dt>
                <dd>{s.chiefEditor}</dd>
              </>
            )}
          </dl>
          <h3>Connect with us</h3>
          <div className="social-links">
            {Object.entries(s.social)
              .filter(([, url]) => url)
              .map(([name, url]) => (
                <a key={name} href={url} target="_blank" rel="noreferrer">
                  {name}
                  <ExternalLink size={15} />
                </a>
              ))}
          </div>
          <p>
            Looking to join the team?{" "}
            <Link to="/join/careers">Submit a career application.</Link>
          </p>
        </div>
      </section>
    </>
  );
}
function Privacy() {
  return (
    <>
      <PageIntro
        eyebrow="PRIVACY & DATA"
        title="Your information, handled with care."
      >
        How information is used in the Seithi Thoon member portal.
      </PageIntro>
      <article className="container section prose narrow">
        <h2>Applications and membership</h2>
        <p>
          We collect your name, contact details, address, blood group, and
          desired role to review your application and manage membership.
          Administrators can view this information. Approved members provide an
          Aadhaar number, an identity document, and a professional portrait for
          their press profile.
        </p>
        <h2>Magazine subscription requests</h2>
        <p>
          Subscription requests collect your name, email, phone number, and
          delivery address so the circulation team can contact you, confirm a
          monthly or yearly plan, and arrange delivery. These details are
          available only to administrators and are not published.
        </p>
        <h2>Identity documents</h2>
        <p>
          Aadhaar numbers and copies are encrypted in storage and accessible
          only to authorized administrators. Your member page shows “Aadhaar
          added” instead of the number. Providing a document does not constitute
          government identity verification.
        </p>
        <h2>Public press cards</h2>
        <p>
          Anyone with the QR code or verification link can see an active
          member’s name, photograph, designation, blood group, phone number, and
          member ID, along with the publication’s contact and registration
          details. Email, address, alternate mobile, and Aadhaar details are
          never included. If selected by an administrator, your name, portrait,
          and designation also appear on the home page.
        </p>
        <h2>Cookies and emails</h2>
        <p>
          We use an essential session cookie for sign-in. Application,
          onboarding, password, and administrative emails are sent to the email
          address you provide. No advertising or tracking cookies are used.
        </p>
        <h2>Access, corrections, and removal</h2>
        <p>
          Contact the press office to request access, correction, or deletion of
          your information, or to withdraw consent. The administrator must
          review the request and remove records and stored documents when
          appropriate. Audit records expire after 180 days and email delivery
          records after 30 days. Membership records are retained until reviewed
          and removed by the publication.
        </p>
        <Link to="/contact" className="button secondary">
          Contact the press office
        </Link>
      </article>
    </>
  );
}
function NewsDetail() {
  const id = useLocation().pathname.split("/").pop(),
    resource = useResource(`/public/news/${id}`),
    n = resource.data;
  useEffect(() => {
    if (!n) return;
    document.title = `${n.title} | Seithi Thoon`;
    const description = document.head.querySelector('meta[name="description"]');
    if (description) description.content = n.excerpt;
    const ogTitle = document.head.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.content = n.title;
    const ogDescription = document.head.querySelector('meta[property="og:description"]');
    if (ogDescription) ogDescription.content = n.excerpt;
  }, [n?.id, n?.title, n?.excerpt]);
  return (
    <section className="container section">
      <Link to="/#newsroom" className="text-link">
        Back to the newsroom
      </Link>
      <ResourceState resource={resource}>
        {n && (
          <article className="article">
            <div className="eyebrow">
              {n.category} · {date(n.publishedAt)}
            </div>
            <h1>{n.title}</h1>
            <p className="article-deck">{n.excerpt}</p>
            <img className="article-cover" src={n.coverUrl} alt={n.title} />
            {n.format === "pdf" && (
              <>
                <a
                  className="button secondary"
                  href={n.documentUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open full edition <ExternalLink size={16} />
                </a>
                <iframe
                  className="pdf-reader"
                  title={`${n.title} PDF edition`}
                  src={n.documentUrl}
                />
              </>
            )}
            {n.format === "docx" && (
              <div
                className="prose document-content"
                dangerouslySetInnerHTML={{ __html: n.html }}
              />
            )}{" "}
            {n.format === "image" && n.documentUrl && (
              <img
                className="article-document"
                src={n.documentUrl}
                alt={`${n.title} full story`}
              />
            )}
          </article>
        )}
      </ResourceState>
    </section>
  );
}

function Login() {
  const { login, user, sessionMessage } = useAuth(),
    navigate = useNavigate(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  if (user)
    return (
      <Navigate
        to={
          user.mustChangePassword
            ? "/change-password"
            : user.role === "admin"
              ? "/admin"
              : "/member"
        }
        replace
      />
    );
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const u = await login(Object.fromEntries(new FormData(e.currentTarget)));
      navigate(
        u.mustChangePassword
          ? "/change-password"
          : u.role === "admin"
            ? "/admin"
            : "/member",
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-page">
      <div className="auth-illustration">
        <span className="eyebrow">THE SEITHI THOON COMMUNITY</span>
        <h1>
          One newsroom.
          <br />
          Many voices.
          <br />
          <em>Yours belongs.</em>
        </h1>
        <p>
          Your work, your identity, and your next chapter — all in one place.
        </p>
        <Newspaper size={70} strokeWidth={0.8} />
      </div>
      <form className="auth-form" onSubmit={submit}>
        <div className="option-icon">
          <LockKeyhole />
        </div>
        <h2>Welcome back.</h2>
        <p>Sign in to your member or administrator account.</p>
        <Notice>{sessionMessage}</Notice>
        <Field
          name="identifier"
          label="Email address or user ID"
          autoComplete="username"
          required
          placeholder="you@example.com or TNST/0001"
        />
        <Field
          name="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={128}
        />
        <Link className="forgot-link" to="/forgot-password">
          Forgot password?
        </Link>
        <Notice>{error}</Notice>
        <Button type="submit" busy={busy}>
          Sign in securely
        </Button>
        <div className="auth-note">
          <ShieldCheck size={17} /> Signed out after 2 minutes of inactivity.
        </div>
        <p className="auth-bottom">
          New to the team? <Link to="/join/careers">Apply to join us</Link>
        </p>
      </form>
    </div>
  );
}
function PasswordPage({ mode }) {
  const { logout } = useAuth(),
    [token] = useState(
      () =>
        new URLSearchParams(window.location.hash.slice(1)).get("token") || "",
    ),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (mode === "reset" && window.location.hash)
      window.history.replaceState(null, "", window.location.pathname);
  }, [mode]);
  async function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (mode !== "forgot" && data.password !== data.confirm) {
      setError("The passwords do not match.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await api(
        mode === "forgot"
          ? "/auth/forgot-password"
          : mode === "reset"
            ? "/auth/reset-password"
            : "/auth/change-password",
        {
          method: "POST",
          body: { ...data, ...(mode === "reset" ? { token } : {}) },
        },
      );
      if (mode === "change") await logout();
      setMessage(result.message);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="container section narrow">
      <form className="panel password-panel" onSubmit={submit}>
        <LockKeyhole size={30} />
        <h1>
          {mode === "forgot"
            ? "Forgot your password?"
            : mode === "change"
              ? "Choose your own password."
              : "Set your password."}
        </h1>
        <p>
          {mode === "forgot"
            ? "We’ll email a secure link to your registered address."
            : "Use at least 12 characters. A unique passphrase works well."}
        </p>
        {message ? (
          <>
            <Notice success>{message}</Notice>
            <Link to="/login" className="button">
              Back to sign in
            </Link>
          </>
        ) : (
          <>
            {mode === "forgot" ? (
              <Field
                label="Email address or user ID"
                name="identifier"
                autoComplete="username"
                required
              />
            ) : (
              <>
                {mode === "change" && (
                  <Field
                    label="Current / temporary password"
                    type="password"
                    name="currentPassword"
                    autoComplete="current-password"
                    required
                  />
                )}
                <Field
                  label="New password"
                  type="password"
                  name="password"
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={72}
                  required
                />
                <Field
                  label="Confirm new password"
                  type="password"
                  name="confirm"
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={72}
                  required
                />
              </>
            )}
            <Notice>
              {error ||
                (mode === "reset" && !token
                  ? "Open the complete link from your email, or request a new password reset."
                  : "")}
            </Notice>
            <Button
              type="submit"
              busy={busy}
              disabled={mode === "reset" && !token}
            >
              {mode === "forgot" ? "Send reset link" : "Save password"}
            </Button>
            {mode === "reset" && (
              <Link className="text-link" to="/forgot-password">
                Request a new link
              </Link>
            )}
          </>
        )}
      </form>
    </section>
  );
}
function Protected({ admin = false }) {
  const { user, ready } = useAuth();
  if (!ready) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.mustChangePassword)
    return <Navigate to="/change-password" replace />;
  if (admin && user.role !== "admin") return <Navigate to="/member" replace />;
  return <Outlet />;
}
function DocumentFields() {
  return (
    <>
      <div className="form-grid">
        <Field
          label="Aadhaar number"
          name="aadhaarNumber"
          inputMode="numeric"
          pattern="[2-9][0-9]{11}"
          maxLength={12}
          autoComplete="off"
          required
          hint="Encrypted and visible only to authorized administrators."
        />
        <Field
          label="Aadhaar copy"
          name="aadhaar"
          type="file"
          accept=".jpg,.jpeg,.png,.webp,.pdf"
          required
          hint="JPEG, PNG, WebP or PDF. Maximum 1 MB."
        />
        <Field
          label="Professional passport-size photo"
          name="photo"
          type="file"
          accept=".jpg,.jpeg,.png,.webp"
          required
          hint="3:4 portrait, minimum 300 × 400 pixels. Maximum 2 MB."
        />
      </div>
      <label className="check-label">
        <input name="documentConsent" type="checkbox" value="true" required />
        <span>
          I consent to storing my identity documents and displaying my name,
          photograph, designation, blood group, phone number, and member ID on
          my public QR verification page.{" "}
          <Link to="/privacy" target="_blank">
            Read the privacy notice.
          </Link>
        </span>
      </label>
    </>
  );
}
function PressCard({ member, publicView = false }) {
  const { settings: s } = useSite();
  const qrUrl = publicView ? member.qrUrl : "/api/member/qr";
  return (
    <div className="press-card">
      <div className="id-top">
        <img src={s.logoUrl} alt="" />
        <div>
          <strong lang="ta">செய்தித்தூண்</strong>
          <span>SEITHI THOON · PRESS & MEDIA</span>
        </div>
      </div>
      <div className="id-label">IDENTITY CARD</div>
      <div className="id-portrait">
        {member.photoUrl ? (
          <img src={member.photoUrl} alt={member.name} />
        ) : (
          <Users size={70} />
        )}
        <span>
          PRGI REG. NO.
          <br />
          {s.registrationNumber}
        </span>
      </div>
      <h2>{member.name}</h2>
      <p className="id-designation">{member.designation}</p>
      <p className="id-number">ID CARD NO. {member.memberId}</p>
      <div className="id-bottom">
        {qrUrl && (
          <img
            src={qrUrl}
            className="member-qr"
            alt="Scan to verify this press member"
          />
        )}
        <div>
          <ShieldCheck size={24} />
          <strong>PRESS MEMBER</strong>
          <small>Issued by {s.name}</small>
        </div>
      </div>
      <div className="id-press">PRESS</div>
    </div>
  );
}
function Member() {
  const { user, setUser, logout } = useAuth(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [replace, setReplace] = useState(false);
  if (user.role === "admin") return <Navigate to="/admin" replace />;
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await api("/member/documents", {
        method: "POST",
        body: new FormData(e.currentTarget),
      });
      setUser(result.user);
      setMessage(result.message);
      setReplace(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="container section">
      <div className="section-heading">
        <div>
          <div className="eyebrow">MEMBER PORTAL</div>
          <h1>Hello, {user.name.split(" ")[0]}.</h1>
          <p>Your identity. Your place in the newsroom.</p>
        </div>
        <button className="button secondary" onClick={() => logout()}>
          <LogOut size={16} />
          Sign out
        </button>
      </div>
      <Notice success>{message}</Notice>
      {!user.documentsSubmittedAt || replace ? (
        <div className="application-layout">
          <form className="panel" onSubmit={submit}>
            <h2>Complete your press profile.</h2>
            <p>Upload your identity documents to activate your member card.</p>
            <DocumentFields />
            <Notice>{error}</Notice>
            <Button busy={busy}>
              Save documents <Upload size={16} />
            </Button>
            {replace && (
              <button
                type="button"
                className="button secondary"
                onClick={() => setReplace(false)}
              >
                Cancel
              </button>
            )}
          </form>
          <aside className="application-aside">
            <ShieldCheck size={36} />
            <h2>Private where it matters.</h2>
            <p>
              Your Aadhaar number and copy are encrypted. Only administrators
              can access them. Your press card never displays Aadhaar details.
            </p>
            <p>
              Use a clear, professional portrait with a plain background, in 3:4
              ratio.
            </p>
          </aside>
        </div>
      ) : (
        <div className="profile-layout">
          <div className="card-preview">
            <PressCard member={user} />
            <div className="card-actions">
              <button
                className="button secondary"
                onClick={() => window.print()}
              >
                <Printer size={16} />
                Print card
              </button>
              <a
                className="button secondary"
                href="/api/member/qr"
                download="press-member-qr.png"
              >
                <Download size={16} />
                QR code
              </a>
            </div>
          </div>
          <div className="panel profile-info">
            <div className="section-heading">
              <h2>Member details</h2>
              <Badge value={user.status} />
            </div>
            <dl className="detail-grid">
              {[
                ["Designation", user.designation],
                ["Member ID", user.memberId],
                ["Blood group", user.bloodGroup],
                ["Mobile", user.phone],
                ["Email", user.email],
                ["Alternate mobile", user.alternateMobile || "Not provided"],
                [
                  "Address",
                  `${user.address}, ${user.city}, ${user.state} – ${user.pincode}`,
                ],
              ].map(([key, val]) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd>{val}</dd>
                </div>
              ))}
            </dl>
            <div className="document-status">
              <ShieldCheck />
              <div>
                <strong>Aadhaar added</strong>
                <p>
                  Your number and document are visible only to administrators.
                </p>
              </div>
            </div>
            <div className="button-row">
              <Link
                className="button secondary"
                to={`/verify/${user.verificationId}`}
              >
                View public card <ExternalLink size={16} />
              </Link>
              <button className="text-link" onClick={() => setReplace(true)}>
                Replace documents
              </button>
              <Link className="text-link" to="/change-password">
                Change password
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
function Verify() {
  const token = useLocation().pathname.split("/").pop(),
    resource = useResource(`/public/verify/${token}`),
    { settings: s } = useSite();
  return (
    <section className="container section verification">
      <div className="eyebrow">PRESS IDENTITY VERIFICATION</div>
      <h1>A verified place in our newsroom.</h1>
      <p className="muted">
        Membership status is checked live with Seithi Thoon.
      </p>
      <ResourceState resource={resource}>
        {resource.data && (
          <div className="profile-layout">
            <PressCard member={resource.data} publicView />
            <div className="panel">
              <div className="verified-label">
                <ShieldCheck />
                <span>Active press member</span>
              </div>
              <h2>{resource.data.name}</h2>
              <dl className="detail-grid">
                {[
                  ["Designation", resource.data.designation],
                  ["Member ID", resource.data.memberId],
                  ["Blood group", resource.data.bloodGroup],
                  ["Phone number", resource.data.phone],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              <hr />
              <h3>Publication details</h3>
              <p>
                <strong>{s.name}</strong>
                <br />
                PRGI {s.registrationNumber}
              </p>
              {s.chiefEditor && <p>Chief editor: {s.chiefEditor}</p>}
              <p>{s.officeLocation}</p>
              {s.email && <a href={`mailto:${s.email}`}>{s.email}</a>}
              {s.governmentQrUrl && (
                <div className="government-qr">
                  <img
                    src={s.governmentQrUrl}
                    alt="Publication registration QR provided by the press"
                  />
                  <span>Publication registration QR</span>
                </div>
              )}
              {s.governmentVerificationUrl && (
                <a
                  className="button secondary"
                  href={s.governmentVerificationUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Publication registration reference <ExternalLink size={16} />
                </a>
              )}
              <p className="fine-print">
                This page confirms membership of the publication. It is not
                government accreditation. This identity is for journalistic
                activities and is non-transferable.
              </p>
            </div>
          </div>
        )}
      </ResourceState>
    </section>
  );
}

function AdminLayout() {
  const { user, logout } = useAuth(),
    [open, setOpen] = useState(false),
    location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);
  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar ${open ? "open" : ""}`}>
        <Brand compact />
        <span className="sidebar-label">PUBLICATION WORKSPACE</span>
        <nav aria-label="Administration">
          <NavLink to="/admin" end>
            <LayoutDashboard size={19} />
            Overview
          </NavLink>
          <NavLink to="/admin/users">
            <Users size={19} />
            Members & applications
          </NavLink>
          <NavLink to="/admin/news">
            <Newspaper size={19} />
            Newsroom
          </NavLink>
          <NavLink to="/admin/subscriptions">
            <ClipboardList size={19} />
            Subscription requests
          </NavLink>
          <NavLink to="/admin/settings">
            <SettingsIcon size={19} />
            Publication settings
          </NavLink>
          <NavLink to="/admin/mail">
            <Mail size={19} />
            Email delivery
          </NavLink>
          <NavLink to="/admin/audit">
            <ShieldCheck size={19} />
            Activity log
          </NavLink>
        </nav>
        <div className="sidebar-bottom">
          <Link to="/">
            <Globe size={17} />
            View public website
          </Link>
          <button onClick={() => logout()}>
            <LogOut size={17} />
            Sign out
          </button>
        </div>
      </aside>
      <div className="admin-main">
        <header className="admin-top">
          <button
            className="icon-button mobile-menu"
            aria-label="Toggle administration navigation"
            onClick={() => setOpen(!open)}
          >
            <Menu />
          </button>
          <span>
            <ShieldCheck size={16} />
            Administration
          </span>
          <div className="admin-avatar">
            <span>{user.name.charAt(0)}</span>
            {user.name}
          </div>
        </header>
        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
function AdminHeading({ eyebrow = "YOUR WORKSPACE", title, children, action }) {
  return (
    <div className="section-heading admin-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        {children && <p>{children}</p>}
      </div>
      {action}
    </div>
  );
}
function Dashboard() {
  const r = useResource("/admin/overview"),
    recent = useResource("/admin/users?status=pending");
  return (
    <>
      <AdminHeading title="A clear view of your publication.">
        Manage your people, your stories, and what comes next.
      </AdminHeading>
      <ResourceState resource={r}>
        <div className="stat-grid">
          {[
            ["Applications to review", r.data?.pending, BriefcaseBusiness],
            ["Active members", r.data?.active, Users],
            ["Total members", r.data?.members, ShieldCheck],
            ["Published stories", r.data?.articles, Newspaper],
            ["Total subscribers", r.data?.subscribers, ClipboardList],
          ].map(([label, value, Icon]) => (
            <div className="stat" key={label}>
              <Icon size={23} />
              <strong>{value}</strong>
              <span>{label}</span>
            </div>
          ))}
        </div>
        {r.data?.failedMail > 0 && (
          <Notice>
            {r.data.failedMail} email(s) failed delivery. Check the Email
            delivery page to retry them.
          </Notice>
        )}
      </ResourceState>
      <div className="panel">
        <div className="section-heading">
          <h2>Awaiting your review</h2>
          <Link className="text-link" to="/admin/users?status=pending">
            View applications
          </Link>
        </div>
        <ResourceState resource={recent}>
          {recent.data?.items.length ? (
            <div className="application-list">
              {recent.data.items.slice(0, 5).map((u) => (
                <Link key={u.id} to={`/admin/users/${u.id}`}>
                  <span className="initial-avatar">{u.name.charAt(0)}</span>
                  <div>
                    <strong>{u.name}</strong>
                    <span>
                      {u.desiredRole} · {u.city}
                    </span>
                  </div>
                  <Badge value={u.status} />
                  <span className="muted">{date(u.createdAt)}</span>
                </Link>
              ))}
            </div>
          ) : (
            <Empty icon={CircleCheck} title="You’re all caught up">
              New career applications will appear here for your review.
            </Empty>
          )}
        </ResourceState>
      </div>
      <div className="admin-quick">
        <Link className="panel" to="/admin/users/new">
          <Plus />
          <h3>Add a press member</h3>
          <p>
            Create a profile, upload documents, and email their first sign-in
            details.
          </p>
        </Link>
        <Link className="panel" to="/admin/news">
          <Newspaper />
          <h3>Publish your next story</h3>
          <p>
            Bring a story, PDF edition, or DOCX article to your digital
            newsroom.
          </p>
        </Link>
        <Link className="panel" to="/admin/subscriptions">
          <ClipboardList />
          <h3>Review subscription requests</h3>
          <p>Assign monthly or yearly plans to interested magazine readers.</p>
        </Link>
      </div>
    </>
  );
}
function Pagination({ page, total, onChange }) {
  return total > 20 ? (
    <div className="pagination">
      <Button
        className="secondary"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        Previous
      </Button>
      <span>
        Page {page} of {Math.ceil(total / 20)}
      </span>
      <Button
        className="secondary"
        disabled={page * 20 >= total}
        onClick={() => onChange(page + 1)}
      >
        Next
      </Button>
    </div>
  ) : null;
}
function AdminUsers() {
  const { settings } = useSite(),
    initialStatus =
      new URLSearchParams(useLocation().search).get("status") || "",
    [filters, setFilters] = useState({
      q: "",
      status: initialStatus,
      role: "",
      city: "",
    }),
    [page, setPage] = useState(1),
    [query, setQuery] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(new URLSearchParams({ ...filters, page }).toString());
    }, 250);
    return () => clearTimeout(timer);
  }, [filters, page]);
  const r = useResource(`/admin/users?${query}`);
  function filter(key, value) {
    setPage(1);
    setFilters((f) => ({ ...f, [key]: value }));
  }
  return (
    <>
      <AdminHeading
        title="People behind the press."
        action={
          <Link className="button" to="/admin/users/new">
            <Plus size={17} />
            Add member
          </Link>
        }
      >
        Review applications and manage your publication’s members.
      </AdminHeading>
      <div className="panel">
        <div className="filters">
          <Field
            label="Search members"
            placeholder="Name, email or member ID"
            value={filters.q}
            onChange={(e) => filter("q", e.target.value)}
          />
          <Select
            label="Status"
            placeholder="All statuses"
            options={["pending", "approved", "active", "inactive", "rejected"]}
            value={filters.status}
            onChange={(e) => filter("status", e.target.value)}
          />
          <Select
            label="Desired role"
            placeholder="All roles"
            options={settings.roles}
            value={filters.role}
            onChange={(e) => filter("role", e.target.value)}
          />
          <Field
            label="City"
            placeholder="All cities"
            value={filters.city}
            onChange={(e) => filter("city", e.target.value)}
          />
        </div>
        <ResourceState resource={r}>
          {r.data?.items.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Member / applicant</th>
                    <th>Role</th>
                    <th>City</th>
                    <th>Status</th>
                    <th>Applied</th>
                    <th>Manage</th>
                  </tr>
                </thead>
                <tbody>
                  {r.data.items.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <strong>{u.name}</strong>
                        <small>{u.memberId || u.email}</small>
                      </td>
                      <td>{u.designation || u.desiredRole}</td>
                      <td>{u.city}</td>
                      <td>
                        <Badge value={u.status} />
                      </td>
                      <td>{date(u.createdAt)}</td>
                      <td>
                        <Link to={`/admin/users/${u.id}`} className="text-link">
                          Review <Eye size={15} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty icon={Users} title="No matching members">
              Try another filter, or add your first member.
            </Empty>
          )}
          <Pagination
            page={page}
            total={r.data?.total || 0}
            onChange={setPage}
          />
        </ResourceState>
      </div>
    </>
  );
}
function AdminUserDetail() {
  const id = useLocation().pathname.split("/").pop(),
    r = useResource(`/admin/users/${id}`),
    u = r.data,
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  async function action(path, method, body) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await api(path, { method, body });
      setMessage(result.message || "Member updated.");
      r.reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Link className="text-link" to="/admin/users">
        Back to members
      </Link>
      <AdminHeading
        eyebrow="MEMBER MANAGEMENT"
        title={u?.name || "Member details"}
      />
      <Notice>{error}</Notice>
      <Notice success>{message}</Notice>
      <ResourceState resource={r}>
        {u && (
          <div className="admin-detail-layout">
            <div className="panel">
              <div className="member-detail-head">
                {u.adminPhotoUrl ? (
                  <img src={u.adminPhotoUrl} alt={u.name} />
                ) : (
                  <span className="initial-avatar large">
                    {u.name.charAt(0)}
                  </span>
                )}
                <div>
                  <h2>{u.name}</h2>
                  <p>{u.memberId || "Career applicant"}</p>
                  <Badge value={u.status} />
                </div>
              </div>
              <dl className="detail-grid">
                {[
                  ["Email", u.email],
                  ["Phone", u.phone],
                  ["Alternate phone", u.alternateMobile || "Not provided"],
                  ["Blood group", u.bloodGroup],
                  ["Desired role", u.desiredRole],
                  ["City", u.city],
                  [
                    "Address",
                    `${u.address}, ${u.city}, ${u.state} – ${u.pincode}`,
                  ],
                  ["Application date", date(u.createdAt)],
                  [
                    "Aadhaar number · admin only",
                    u.aadhaarNumber || "Not submitted",
                  ],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              {u.adminQrUrl && (
                <div className="admin-member-qr">
                  <img
                    src={u.adminQrUrl}
                    alt={`Permanent verification QR for ${u.name}`}
                  />
                  <div>
                    <h3>Permanent member QR code</h3>
                    <p>
                      Print this QR on the physical ID card. It always opens
                      this memberâ€™s live verification profile.
                    </p>
                    <div className="button-row">
                      <a
                        className="button secondary"
                        href={u.adminQrUrl}
                        download={`${u.memberId || "member"}-qr.png`}
                      >
                        <Download size={16} /> Download QR
                      </a>
                      {u.verificationId && (
                        <Link
                          className="text-link"
                          to={`/verify/${u.verificationId}`}
                        >
                          View verification profile <ExternalLink size={15} />
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              )}
              {u.aadhaarUrl && (
                <a
                  href={u.aadhaarUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="button secondary"
                >
                  <FileText size={17} />
                  View private Aadhaar copy
                </a>
              )}
            </div>
            <div className="panel member-controls">
              <h2>Manage profile</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  action(
                    `/admin/users/${id}${u.status === "pending" ? "/approve" : ""}`,
                    u.status === "pending" ? "POST" : "PATCH",
                    {
                      designation: new FormData(e.currentTarget).get(
                        "designation",
                      ),
                    },
                  );
                }}
              >
                <Field
                  key={u.designation}
                  label="Designation"
                  name="designation"
                  defaultValue={u.designation || u.desiredRole}
                  required
                  maxLength={100}
                />
                <Button busy={busy}>
                  {u.status === "pending"
                    ? "Approve & send invitation"
                    : "Save designation"}
                  <Check size={16} />
                </Button>
              </form>
              {u.status === "pending" && (
                <Button
                  className="danger secondary"
                  busy={busy}
                  onClick={() => {
                    if (window.confirm("Reject this career application?"))
                      action(`/admin/users/${id}`, "PATCH", {
                        status: "rejected",
                      });
                  }}
                >
                  Reject application
                </Button>
              )}
              {["active", "inactive"].includes(u.status) && (
                <>
                  <hr />
                  <h3>Account access</h3>
                  <Button
                    className="secondary"
                    busy={busy}
                    onClick={() => {
                      if (
                        window.confirm(
                          `${u.status === "active" ? "Deactivate" : "Activate"} this member? Their public verification page will reflect this status.`,
                        )
                      )
                        action(`/admin/users/${id}`, "PATCH", {
                          status: u.status === "active" ? "inactive" : "active",
                        });
                    }}
                  >
                    {u.status === "active"
                      ? "Deactivate member"
                      : "Activate member"}
                  </Button>
                </>
              )}
              {["active", "approved"].includes(u.status) && (
                <Button
                  className="secondary"
                  busy={busy}
                  onClick={() =>
                    action(`/admin/users/${id}/reset-password`, "POST")
                  }
                >
                  Email password reset <Mail size={16} />
                </Button>
              )}
              <hr />
              <label className="toggle-row">
                <div>
                  <strong>Display in hero section</strong>
                  <p>Show their photo and designation on the home page.</p>
                </div>
                <input
                  type="checkbox"
                  role="switch"
                  checked={u.showInHero}
                  disabled={busy || u.status !== "active"}
                  onChange={(e) =>
                    action(`/admin/users/${id}`, "PATCH", {
                      showInHero: e.target.checked,
                    })
                  }
                />
              </label>
              {u.status === "approved" && (
                <p className="muted">
                  Waiting for password setup and document submission.
                </p>
              )}
            </div>
          </div>
        )}
      </ResourceState>
    </>
  );
}
function AdminAddUser() {
  const { settings } = useSite(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    navigate = useNavigate();
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = new FormData(e.currentTarget);
    data.set("consent", "true");
    try {
      const result = await api("/admin/users", { method: "POST", body: data });
      navigate(`/admin/users/${result.user.id}`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <AdminHeading title="Welcome a new press member.">
        A unique temporary password will be emailed. They must replace it on
        first sign-in.
      </AdminHeading>
      <form className="panel" onSubmit={submit}>
        <h2>Member information</h2>
        {!settings.roles.length && (
          <Notice>
            Add at least one role in Publication settings before creating a
            member.
          </Notice>
        )}
        <ApplicationFields />
        <Field
          name="designation"
          label="Assigned designation"
          required
          maxLength={100}
        />
        <hr />
        <h2>Identity documents</h2>
        <p>Confirm you have the member’s permission to upload these details.</p>
        <DocumentFields />
        <Notice>{error}</Notice>
        <Button busy={busy} disabled={!settings.roles.length}>
          Create member & email credentials <Plus size={17} />
        </Button>
      </form>
    </>
  );
}
function AdminNews() {
  const [page, setPage] = useState(1),
    r = useResource(`/admin/news?page=${page}`),
    [adding, setAdding] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const form = e.currentTarget;
    try {
      await api("/admin/news", { method: "POST", body: new FormData(form) });
      setAdding(false);
      setMessage(
        "Story saved. Published stories are now visible in the newsroom.",
      );
      r.reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function change(n, remove) {
    if (
      remove &&
      !window.confirm(`Permanently delete “${n.title}” and its files?`)
    )
      return;
    setBusy(true);
    setError("");
    try {
      await api(`/admin/news/${n.id}`, {
        method: remove ? "DELETE" : "PATCH",
        ...(!remove ? { body: { published: !n.published } } : {}),
      });
      r.reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <AdminHeading
        title="Your digital newsroom."
        action={
          <Button onClick={() => setAdding(!adding)}>
            <Plus size={17} />
            {adding ? "Close editor" : "Add story"}
          </Button>
        }
      >
        Publish stories, magazine pages, and full editions.
      </AdminHeading>
      <Notice>{error}</Notice>
      <Notice success>{message}</Notice>
      {adding && (
        <form className="panel news-form" onSubmit={submit}>
          <h2>Create a story</h2>
          <div className="form-grid">
            <Field
              name="title"
              label="Headline"
              required
              maxLength={180}
              className="full"
            />
            <Field label="Summary" className="full">
              <textarea name="excerpt" required maxLength={600} rows={3} />
            </Field>
            <Select
              label="Category"
              name="category"
              options={[
                "Tamil Nadu",
                "India",
                "World",
                "Culture",
                "Community",
                "Editorial",
              ]}
              required
            />
            <Select
              label="Visibility"
              name="published"
              options={[
                { value: "false", label: "Save as draft" },
                { value: "true", label: "Publish now" },
              ]}
              required
            />
            <Field
              name="cover"
              type="file"
              label="Story cover image"
              accept=".jpg,.jpeg,.png,.webp"
              required
              hint="16:9 ratio; at least 800 × 450 px. Recommended 1600 × 900. Up to 5 MB."
            />
            <Field
              name="document"
              type="file"
              label="Full story / edition (optional)"
              accept=".jpg,.jpeg,.png,.webp,.pdf,.docx"
              hint="Image, PDF or DOCX, up to 10 MB. PDF preserves magazine layouts; DOCX displays sanitized text."
            />
          </div>
          <Button busy={busy}>
            Save story <Check size={17} />
          </Button>
        </form>
      )}
      <div className="panel">
        <ResourceState resource={r}>
          {r.data?.items.length ? (
            <div className="admin-news-list">
              {r.data.items.map((n) => (
                <article key={n.id}>
                  <img src={n.coverUrl} alt="" />
                  <div>
                    <div className="eyebrow">
                      {n.category} · {n.format}
                    </div>
                    <h3>{n.title}</h3>
                    <Badge value={n.published ? "published" : "draft"} />
                  </div>
                  <div className="button-row">
                    {n.published && (
                      <Link to={`/news/${n.id}`} className="button secondary">
                        View
                      </Link>
                    )}
                    <Button
                      className="secondary"
                      busy={busy}
                      onClick={() => change(n, false)}
                    >
                      {n.published ? "Unpublish" : "Publish"}
                    </Button>
                    <button
                      className="icon-button danger"
                      aria-label={`Delete ${n.title}`}
                      disabled={busy}
                      onClick={() => change(n, true)}
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <Empty title="A new story starts here">
              Upload a story or edition to begin building your newsroom.
            </Empty>
          )}
          <Pagination
            page={page}
            total={r.data?.total || 0}
            onChange={setPage}
          />
        </ResourceState>
      </div>
    </>
  );
}
function AdminSettings() {
  const { settings: s, refreshSettings } = useSite(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [managedRoles, setManagedRoles] = useState(s.roles || []),
    [roleDraft, setRoleDraft] = useState("");
  useEffect(() => {
    setManagedRoles(s.roles || []);
  }, [JSON.stringify(s.roles || [])]);
  function addRole() {
    const role = roleDraft.trim().replace(/\s+/g, " ");
    setError("");
    if (!role) return;
    if (role.length > 100) {
      setError("A role name can contain no more than 100 characters.");
      return;
    }
    if (
      managedRoles.some(
        (existing) => existing.toLocaleLowerCase() === role.toLocaleLowerCase(),
      )
    ) {
      setError("That role is already in the list.");
      return;
    }
    if (managedRoles.length >= 50) {
      setError("You can add no more than 50 roles.");
      return;
    }
    setManagedRoles((roles) => [...roles, role]);
    setRoleDraft("");
  }
  function removeRole(role) {
    setManagedRoles((roles) => roles.filter((item) => item !== role));
  }
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = Object.fromEntries(new FormData(e.currentTarget)),
      social = {};
    for (const name of [
      "whatsapp",
      "facebook",
      "instagram",
      "youtube",
      "threads",
    ]) {
      social[name] = data[name];
      delete data[name];
    }
    try {
      const result = await api("/admin/settings", {
        method: "PUT",
        body: { ...data, roles: managedRoles, social },
      });
      setMessage(result.message);
      refreshSettings();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function imageUpload(e, kind) {
    const file = e.target.files[0];
    if (!file) return;
    const data = new FormData();
    data.set("file", file);
    setBusy(true);
    setError("");
    try {
      const result = await api(`/admin/settings/${kind}`, {
        method: "POST",
        body: data,
      });
      setMessage(result.message);
      refreshSettings();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
    e.target.value = "";
  }
  return (
    <>
      <AdminHeading title="The details that define your press.">
        Update public contact information, branding, and registration
        references.
      </AdminHeading>
      <Notice>{error}</Notice>
      <Notice success>{message}</Notice>
      <form
        className="panel settings-form"
        onSubmit={save}
        key={JSON.stringify(s)}
      >
        <h2>Publication information</h2>
        <div className="form-grid">
          {[
            ["name", "Publication name"],
            ["email", "Contact email"],
            ["phone", "Contact phone"],
            ["chiefEditor", "Chief editor"],
            ["registrationNumber", "PRGI registration number"],
          ].map(([name, label]) => (
            <Field
              key={name}
              name={name}
              label={label}
              type={name === "email" ? "email" : "text"}
              defaultValue={s[name] || ""}
              required={["name", "registrationNumber"].includes(name)}
            />
          ))}
          <Field
            name="officeLocation"
            label="Office address"
            defaultValue={s.officeLocation}
            required
            className="full"
          />
        </div>
        <hr />
        <section className="role-manager" aria-labelledby="role-manager-title">
          <h2 id="role-manager-title">Career roles</h2>
          <p>
            Only roles in this list appear in career applications, member
            creation, and role filters.
          </p>
          <div className="role-add-row">
            <Field label="New role" className="role-input">
              <input
                value={roleDraft}
                onChange={(event) => setRoleDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addRole();
                  }
                }}
                maxLength={100}
                placeholder="For example, Sub Editor"
              />
            </Field>
            <Button type="button" className="secondary" onClick={addRole}>
              <Plus size={17} /> Add role
            </Button>
          </div>
          {managedRoles.length ? (
            <div className="role-list" aria-label="Available career roles">
              {managedRoles.map((role) => (
                <span className="role-chip" key={role}>
                  {role}
                  <button
                    type="button"
                    onClick={() => removeRole(role)}
                    aria-label={`Remove ${role}`}
                  >
                    <X size={15} />
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <Notice>
              No roles are available. Career applications and new-member
              creation remain unavailable until you add and save a role.
            </Notice>
          )}
        </section>
        <hr />
        <h2>Social channels</h2>
        <p>Use the full HTTPS link. Leave blank to hide a channel.</p>
        <div className="form-grid">
          {["whatsapp", "facebook", "instagram", "youtube", "threads"].map(
            (name) => (
              <Field
                key={name}
                name={name}
                label={name.charAt(0).toUpperCase() + name.slice(1)}
                type="url"
                defaultValue={s.social?.[name] || ""}
                placeholder="https://"
              />
            ),
          )}
        </div>
        <hr />
        <h2>Registration reference</h2>
        <Field
          name="governmentVerificationUrl"
          label="Government / publication registration URL"
          type="url"
          defaultValue={s.governmentVerificationUrl || ""}
          hint="Add the authentic registration reference. This is separate from each member’s QR code."
        />
        <Button busy={busy}>
          Save publication details <Check size={17} />
        </Button>
      </form>
      <div className="panel branding-assets">
        <h2>Brand assets</h2>
        <div className="form-grid">
          <div>
            <img
              className="settings-logo"
              src={s.logoUrl}
              alt="Current publication logo"
            />
            <Field
              label="Replace logo"
              type="file"
              accept=".png,.jpg,.jpeg,.webp"
              disabled={busy}
              onChange={(e) => imageUpload(e, "logo")}
              hint="PNG, JPEG or WebP. Maximum 2 MB."
            />
          </div>
          <div>
            {s.governmentQrUrl && (
              <img
                className="settings-logo"
                src={s.governmentQrUrl}
                alt="Current publication registration QR"
              />
            )}
            <Field
              label="Central government / press registration QR"
              type="file"
              accept=".png,.jpg,.jpeg,.webp"
              disabled={busy}
              onChange={(e) => imageUpload(e, "governmentQr")}
              hint="Upload the authentic QR supplied by the publication. Maximum 2 MB. Shown on all public member verification pages."
            />
          </div>
        </div>
      </div>
    </>
  );
}
function AdminSubscriptions() {
  const [page, setPage] = useState(1),
    [filters, setFilters] = useState({ q: "", type: "" }),
    query = new URLSearchParams({ page, ...filters }).toString(),
    resource = useResource(`/admin/subscriptions?${query}`),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  function filter(key, value) {
    setPage(1);
    setFilters((current) => ({ ...current, [key]: value }));
  }
  async function update(id, type) {
    setError("");
    setMessage("");
    try {
      await api(`/admin/subscriptions/${id}`, {
        method: "PATCH",
        body: { type },
      });
      setMessage("Subscription type updated.");
      resource.reload();
    } catch (updateError) {
      setError(updateError.message);
    }
  }
  return (
    <>
      <AdminHeading title="Magazine subscription requests.">
        Review reader contact and delivery details, then assign a monthly or
        yearly subscription type.
      </AdminHeading>
      <div className="filters panel">
        <Field label="Search">
          <input
            value={filters.q}
            onChange={(event) => filter("q", event.target.value)}
            placeholder="Name, email, or phone"
          />
        </Field>
        <Select
          label="Subscription type"
          value={filters.type}
          onChange={(event) => filter("type", event.target.value)}
          options={[
            { value: "unassigned", label: "Unassigned" },
            { value: "monthly", label: "Monthly" },
            { value: "yearly", label: "Yearly" },
          ]}
          placeholder="All types"
        />
      </div>
      <Notice>{error}</Notice>
      <Notice success>{message}</Notice>
      <div className="panel">
        <ResourceState resource={resource}>
          {resource.data?.items.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>Subscriber</th><th>Phone</th><th>Delivery address</th><th>Requested</th><th>Type</th></tr>
                </thead>
                <tbody>
                  {resource.data.items.map((item) => (
                    <tr key={item._id}>
                      <td><strong>{item.name}</strong><br /><a href={`mailto:${item.email}`}>{item.email}</a></td>
                      <td><a href={`tel:${item.phone}`}>{item.phone}</a></td>
                      <td className="address-cell">{item.address}</td>
                      <td>{date(item.createdAt)}</td>
                      <td>
                        <span className="select-wrap compact-select">
                          <select value={item.type} aria-label={`Subscription type for ${item.name}`} onChange={(event) => update(item._id, event.target.value)}>
                            <option value="unassigned">Unassigned</option>
                            <option value="monthly">Monthly</option>
                            <option value="yearly">Yearly</option>
                          </select>
                          <ChevronDown size={15} />
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty icon={ClipboardList} title="No subscription requests">
              New magazine subscription requests will appear here.
            </Empty>
          )}
        </ResourceState>
        <Pagination page={page} total={resource.data?.total || 0} onChange={setPage} />
      </div>
    </>
  );
}
function AdminMail() {
  const r = useResource("/admin/mail"),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  async function retry(id) {
    try {
      const result = await api(`/admin/mail/${id}/retry`, { method: "POST" });
      setMessage(result.message);
      r.reload();
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <>
      <AdminHeading
        title="Every important message, accounted for."
        action={
          <Button className="secondary" onClick={r.reload}>
            <RefreshCw size={16} />
            Refresh
          </Button>
        }
      >
        Email delivery history. Failed deliveries retry automatically up to
        eight times.
      </AdminHeading>
      <Notice>{error}</Notice>
      <Notice success>{message}</Notice>
      <div className="panel">
        <ResourceState resource={r}>
          {r.data?.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Message</th>
                    <th>Status</th>
                    <th>Attempts</th>
                    <th>Created</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {r.data.map((j) => (
                    <tr key={j._id}>
                      <td>{j.kind}</td>
                      <td>
                        <Badge value={j.status} />
                      </td>
                      <td>{j.attempts}</td>
                      <td>{date(j.createdAt)}</td>
                      <td>
                        {j.status === "failed" ? (
                          <Button
                            className="secondary"
                            onClick={() => retry(j._id)}
                          >
                            Retry
                          </Button>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty icon={Mail} title="No messages yet">
              Application and membership emails will be tracked here.
            </Empty>
          )}
        </ResourceState>
      </div>
    </>
  );
}
function AdminAudit() {
  const r = useResource("/admin/audit");
  return (
    <>
      <AdminHeading title="A record of important actions.">
        The latest 100 administrative, document-access, and account events.
        Retained for 180 days.
      </AdminHeading>
      <div className="panel">
        <ResourceState resource={r}>
          {r.data?.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Who</th>
                    <th>Action</th>
                    <th>Record</th>
                    <th>When</th>
                  </tr>
                </thead>
                <tbody>
                  {r.data.map((a) => (
                    <tr key={a._id}>
                      <td>{a.actor?.name || "System"}</td>
                      <td>{a.action}</td>
                      <td>
                        <code>{a.target}</code>
                      </td>
                      <td>{new Date(a.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty icon={ShieldCheck} title="No activity recorded" />
          )}
        </ResourceState>
      </div>
    </>
  );
}
function NotFound() {
  return (
    <section className="container section narrow">
      <Empty title="This page is off the press.">
        We couldn’t find the page you’re looking for.
      </Empty>
      <Link className="button centered" to="/">
        Return home
      </Link>
    </section>
  );
}
class ErrorBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="container section">
        <h1>Something didn’t load correctly.</h1>
        <p>Reload the page to try again.</p>
        <button className="button" onClick={() => window.location.reload()}>
          Reload
        </button>
      </div>
    ) : (
      this.props.children
    );
  }
}
function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Providers>
          <Routes>
            <Route element={<PublicLayout />}>
              <Route index element={<Home />} />
              <Route path="about" element={<About />} />
              <Route path="join" element={<Join />} />
              <Route path="join/careers" element={<Careers />} />
              <Route path="join/advertise" element={<Advertise />} />
              <Route path="contact" element={<Contact />} />
              <Route path="subscribe" element={<Subscribe />} />
              <Route path="privacy" element={<Privacy />} />
              <Route path="news/:id" element={<NewsDetail />} />
              <Route path="login" element={<Login />} />
              <Route
                path="forgot-password"
                element={<PasswordPage mode="forgot" />}
              />
              <Route
                path="set-password"
                element={<PasswordPage mode="reset" />}
              />
              <Route
                path="change-password"
                element={<PasswordPage mode="change" />}
              />
              <Route path="verify/:token" element={<Verify />} />
              <Route element={<Protected />}>
                <Route path="member" element={<Member />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Route>
            <Route element={<Protected admin />}>
              <Route path="admin" element={<AdminLayout />}>
                <Route index element={<Dashboard />} />
                <Route path="users" element={<AdminUsers />} />
                <Route path="users/new" element={<AdminAddUser />} />
                <Route path="users/:id" element={<AdminUserDetail />} />
                <Route path="news" element={<AdminNews />} />
                <Route path="subscriptions" element={<AdminSubscriptions />} />
                <Route path="settings" element={<AdminSettings />} />
                <Route path="mail" element={<AdminMail />} />
                <Route path="audit" element={<AdminAudit />} />
              </Route>
            </Route>
          </Routes>
        </Providers>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
createRoot(document.getElementById("root")).render(<App />);
