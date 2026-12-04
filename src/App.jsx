import { useEffect, useState } from "react";
import { hasSupabase, sb } from "./supabase";
import { SCHOOL, Avatar, isStaff, useHash } from "./lib";
import { DEMO_ME, DEMO_PROF } from "./demoData";
import {
  Directory, Events, Feed, Home, Mentors, Opportunities, Person, Post, Profile, Resources, Review,
} from "./views";

export default function App() {
  const [me, setMe] = useState(hasSupabase ? undefined : null);
  const [prof, setProf] = useState(null);
  const [menu, setMenu] = useState(false);
  const [preview, setPreview] = useState(() => !hasSupabase || sessionStorage.getItem("ac-preview") === "1");
  const view = useHash();

  function enterPreview() {
    sessionStorage.setItem("ac-preview", "1");
    setPreview(true);
    if (!location.hash || location.hash === "#") location.hash = "home";
  }
  function exitPreview() {
    if (!hasSupabase) return;
    sessionStorage.removeItem("ac-preview");
    setPreview(false);
    location.hash = "";
  }

  async function loadProf(user) {
    if (!user) return setProf(null);
    const { data, error } = await sb.from("profiles").select("*").eq("id", user.id).maybeSingle();
    if (data) return setProf(data);
    const meta = user.user_metadata || {};
    const role = ["student", "graduate", "professor"].includes(meta.role) ? meta.role : "student";
    const row = {
      id: user.id,
      full_name: meta.full_name || (user.email || "Student").split("@")[0],
      role,
      verified: true,
      dept: "",
      bio: "",
      interests: [],
    };
    const { data: created, error: upsertError } = await sb.from("profiles").upsert(row).select("*").maybeSingle();
    if (created) return setProf(created);
    if (error || upsertError) console.warn(upsertError || error);
    setProf(row);
  }
  useEffect(() => {
    if (!hasSupabase || !sb) {
      setMe(null);
      setPreview(true);
      return undefined;
    }
    const { data } = sb.auth.onAuthStateChange((_e, s) => {
      const user = s?.user ?? null;
      setMe(user);
      if (user) {
        sessionStorage.removeItem("ac-preview");
        setPreview(false);
      }
      setTimeout(() => loadProf(user), 0);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (me === undefined && !preview) return <p className="mut" style={{ padding: 24 }}>Loading…</p>;
  if (!me && !preview) return <Auth onPreview={enterPreview} />;
  const demo = preview && !me;
  const user = me || (demo ? DEMO_ME : null);
  const profile = prof || (demo ? DEMO_PROF : null);
  if (!profile) return <p className="mut" style={{ padding: 24 }}>Loading your profile…</p>;

  const [name, ...rest] = view.split("-");
  const id = rest.join("-");
  const items = [
    ["home", "Home"], ["blogs", "Stories"], ["discussions", "Talk"],
    ["directory", "People"], ["mentors", "Mentors"], ["events", "Events"],
    ["jobs", "Jobs"], ["resources", "Guides"],
    ...(isStaff(profile) ? [["review", "Review"]] : []),
  ];
  const dock = [["home", "Home"], ["blogs", "Stories"], ["directory", "People"], ["events", "Events"], ["profile", "You"]];
  const extra = items.filter(([k]) => !["home", "blogs", "directory", "events", "profile"].includes(k));
  const cur = name === "post" ? "blogs" : name === "opportunities" ? "jobs" : (name || "home");
  const props = { me: user, prof: profile, demo };
  const dockOn = (k) => k === cur || (k === "blogs" && name === "post") || (k === "profile" && name === "profile");

  return (
    <>
      <header>
        <div className="bar">
          <a className="brand" href="#home">
            <span className="mark">AC</span>
            <span className="brand-text">
              <strong>Alumni Connect</strong>
              <em>{SCHOOL === "your school" ? "your people" : SCHOOL}</em>
            </span>
          </a>
          <nav className="topnav" aria-label="Main">
            {items.map(([k, l]) => <a key={k} href={`#${k}`} className={k === cur ? "on" : ""}>{l}</a>)}
          </nav>
          <div className={`more${menu ? " open" : ""}`}>
            <button className="more-btn" aria-expanded={menu} onClick={() => setMenu((v) => !v)}>More</button>
            <div className="more-panel" onClick={() => setMenu(false)}>
              {extra.map(([k, l]) => <a key={k} href={`#${k}`} className={k === cur ? "on" : ""}>{l}</a>)}
            </div>
          </div>
          <a className="who" href="#profile">
            <Avatar name={profile.full_name} size={34} />
            <span>{profile.full_name}</span>
          </a>
        </div>
      </header>
      {demo && (
        <div className="banner">
          {hasSupabase
            ? "Sample campus so you can see the product. Stories, people, events and jobs are examples — create an account to use the live network."
            : "This deploy has no database keys, so you are in sample mode. In Render → Environment add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then trigger a new deploy."}
        </div>
      )}
      {!demo && !profile.verified && <div className="banner">Your account is waiting for verification. You can read everything; posting unlocks after the counselling team confirms you.</div>}
      <main>
        {name === "discussions" ? <Feed kind="discussion" {...props} />
          : name === "post" ? <Post id={id} {...props} />
          : name === "person" ? <Person id={id} {...props} />
          : name === "mentors" ? <Mentors {...props} />
          : name === "directory" ? <Directory {...props} />
          : name === "events" ? <Events {...props} />
          : name === "jobs" || name === "opportunities" ? <Opportunities {...props} />
          : name === "resources" ? <Resources {...props} />
          : name === "review" ? <Review {...props} />
          : name === "profile" ? <Profile {...props} onSaved={() => loadProf(me)} onExitPreview={exitPreview} />
          : name === "blogs" ? <Feed kind="blog" {...props} />
          : <Home {...props} />}
      </main>
      <footer>Private to {SCHOOL}. Posts go through counselling before they land.</footer>
      <nav className="dock" aria-label="Primary">
        {dock.map(([k, l]) => (
          <a key={k} href={`#${k}`} className={dockOn(k) ? "on" : ""}>
            <DockIcon name={k} />
            {l}
          </a>
        ))}
      </nav>
    </>
  );
}

function DockIcon({ name }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round" };
  if (name === "home") return <svg width="22" height="22" viewBox="0 0 24 24" {...common}><path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z" /></svg>;
  if (name === "blogs") return <svg width="22" height="22" viewBox="0 0 24 24" {...common}><path d="M5 5h14v14H5zM8 9h8M8 12h8M8 15h5" /></svg>;
  if (name === "directory") return <svg width="22" height="22" viewBox="0 0 24 24" {...common}><path d="M16 19a4 4 0 0 0-8 0M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM20 19a3.5 3.5 0 0 0-3-3.4M19 8.5a2.5 2.5 0 1 0-1 4.8" /></svg>;
  if (name === "events") return <svg width="22" height="22" viewBox="0 0 24 24" {...common}><path d="M5 6h14v14H5zM5 10h14M9 6V4M15 6V4" /></svg>;
  return <svg width="22" height="22" viewBox="0 0 24 24" {...common}><path d="M12 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM6 19a6 6 0 0 1 12 0" /></svg>;
}

function Auth({ onPreview }) {
  const [mode, setMode] = useState("up");
  const [f, setF] = useState({ name: "", role: "student", email: "", pw: "" });
  const [msg, setMsg] = useState("");
  const [info, setInfo] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function submit(e) {
    e?.preventDefault();
    setMsg(""); setInfo("");
    if (mode === "up" && !f.name.trim()) return setMsg("Add your full name.");
    if (!f.email || f.pw.length < 8) return setMsg("Enter your email and a password of at least 8 characters.");
    if (!hasSupabase || !sb) {
      return setMsg("This deploy has no database keys. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Render, then redeploy.");
    }
    const origin = typeof window !== "undefined" ? window.location.origin : undefined;
    if (mode === "in") {
      const { error } = await sb.auth.signInWithPassword({ email: f.email.trim(), password: f.pw });
      if (!error) return;
      if (/email logins are disabled/i.test(error.message)) {
        setMsg("Email login is turned off in Supabase.");
        setInfo("Open Authentication → Providers → Email, turn Email on, save, and leave Confirm email off.");
      } else if (/invalid login credentials/i.test(error.message)) {
        setMsg("No account for this email yet, or the password is wrong.");
        setInfo("First time here? Create an account. If you already signed up, in Supabase turn Confirm email off (Authentication → Providers → Email) and run confirm-users.sql, then try again.");
      } else if (/confirm|not confirmed/i.test(error.message)) {
        setMsg("This account still needs email confirmation.");
        setInfo("In Supabase SQL Editor run confirm-users.sql from this project, then sign in again. Also add this site under Authentication → URL Configuration.");
      } else if (/failed to fetch|network/i.test(error.message)) {
        setMsg("Cannot reach the database from this site.");
        setInfo("In Supabase → Authentication → URL Configuration, add this site as a Site URL: " + origin);
      } else setMsg(error.message);
    } else {
      const { data, error } = await sb.auth.signUp({
        email: f.email.trim(), password: f.pw,
        options: {
          data: { full_name: f.name.trim(), role: f.role },
          emailRedirectTo: origin,
        },
      });
      if (error) {
        if (/email logins are disabled/i.test(error.message)) {
          setMsg("Email login is turned off in Supabase.");
          setInfo("Open Authentication → Providers → Email, turn Email on, save, and leave Confirm email off.");
          return;
        }
        return setMsg(error.message);
      }
      if (!data.session) {
        const { error: signInError } = await sb.auth.signInWithPassword({ email: f.email.trim(), password: f.pw });
        if (!signInError) return;
        setMode("in");
        setInfo("Account created. If sign-in fails, turn Confirm email off in Supabase (Authentication → Providers → Email), run confirm-users.sql, and add this site under Authentication → URL Configuration.");
      }
    }
  }
  return (
    <div className="auth-page">
      <section className="auth-brand">
        <p className="kicker">private · your year · still here</p>
        <h1>Stay close.</h1>
        <p>
          {SCHOOL === "your school"
            ? "Stories, mentors and jobs from people who actually went here. Not another public feed."
            : `${SCHOOL} after the bell: stories, mentors and real openings.`}
        </p>
        <ul className="auth-points">
          <li>Honest blogs, not the prospectus version</li>
          <li>Ask someone a year ahead — they actually reply</li>
          <li>Events, internships, a people list that is just us</li>
        </ul>
      </section>
      <div className="auth-wrap">
        <div className="auth">
          <form className="card" onSubmit={submit}>
            <h2>{mode === "in" ? "Get in" : "Join your year"}</h2>
            <p className="mut sm">{mode === "up" ? "First time? Make an account. Sign-in is for after that." : "Students, grads and staff only."}</p>
            {msg && <p className="err">{msg}</p>}
            {info && <p className="sm mut" style={{ marginTop: msg ? -4 : 0 }}>{info}</p>}
            {mode === "up" && <>
              <label className="lbl" htmlFor="full-name">Full name</label>
              <input id="full-name" value={f.name} onChange={set("name")} />
              <label className="lbl" htmlFor="role">I am a</label>
              <select id="role" value={f.role} onChange={set("role")}>
                <option value="student">Student</option>
                <option value="graduate">Graduate</option>
                <option value="professor">Professor</option>
              </select>
            </>}
            <label className="lbl" htmlFor="email">Email</label>
            <input id="email" type="email" autoComplete="email" value={f.email} onChange={set("email")} />
            <label className="lbl" htmlFor="pw">Password</label>
            <input id="pw" type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} placeholder="8 or more characters" value={f.pw} onChange={set("pw")} />
            <button className="btn" style={{ width: "100%" }} type="submit">{mode === "in" ? "Sign in" : "Let’s go"}</button>
            <button className="btn g" style={{ width: "100%", marginTop: 8 }} type="button" onClick={onPreview}>Just look around</button>
            <p className="sm" style={{ textAlign: "center", marginBottom: 0 }}>
              <a href="#" onClick={(e) => { e.preventDefault(); setMsg(""); setInfo(""); setMode(mode === "in" ? "up" : "in"); }}>
                {mode === "in" ? "New? Join your year" : "Already in? Sign in"}
              </a>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
