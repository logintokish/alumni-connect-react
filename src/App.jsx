import { useEffect, useState } from "react";
import { hasSupabase, sb } from "./supabase";
import { SCHOOL, Avatar, useHash } from "./lib";
import { DEMO_ME, DEMO_PROF } from "./demoData";
import { CampusFeed, People, Person, Profile } from "./views";

export default function App() {
  const [me, setMe] = useState(hasSupabase ? undefined : null);
  const [prof, setProf] = useState(null);
  const [q, setQ] = useState("");
  const [preview, setPreview] = useState(() => !hasSupabase || sessionStorage.getItem("ac-preview") === "1");
  const view = useHash();

  function enterPreview() {
    sessionStorage.setItem("ac-preview", "1");
    setPreview(true);
    location.hash = "home";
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

  const [requests, setRequests] = useState(0);
  useEffect(() => {
    if (!me || !sb) return setRequests(0);
    const load = () => sb.from("follows").select("follower", { count: "exact", head: true }).eq("following", me.id).eq("status", "pending")
      .then(({ count, error }) => setRequests(error ? 0 : count || 0));
    load();
    window.addEventListener("friends-changed", load);
    return () => window.removeEventListener("friends-changed", load);
  }, [me, view]);

  if (me === undefined && !preview) return <p className="mut" style={{ padding: 24 }}>Loading…</p>;
  if (!me && !preview) return <Auth onPreview={enterPreview} />;
  const demo = preview && !me;
  const user = me || (demo ? DEMO_ME : null);
  const profile = prof || (demo ? DEMO_PROF : null);
  if (!profile) return <p className="mut" style={{ padding: 24 }}>Loading your profile…</p>;

  const [name, ...rest] = view.split("-");
  const id = rest.join("-");
  const props = { me: { ...user, full_name: profile.full_name, avatar_url: profile.avatar_url }, prof: profile, demo };
  const cur = name === "person" ? "people" : (name || "home");

  function search(e) {
    e.preventDefault();
    location.hash = "people";
  }

  return (
    <>
      <header>
        <div className="bar">
          <a className="brand" href="#home">
            <span className="mark">AC</span>
            <span className="brand-text">
              <strong>Alumni Connect</strong>
              {SCHOOL !== "your school" && <em>{SCHOOL}</em>}
            </span>
          </a>
          <form className="search" onSubmit={search}>
            <input
              placeholder="Search people"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onFocus={() => { if (cur !== "people") location.hash = "people"; }}
            />
          </form>
          <nav className="topnav" aria-label="Main">
            <a href="#home" className={cur === "home" ? "on" : ""}>Home</a>
            <a href="#people" className={cur === "people" ? "on" : ""}>Friends{requests > 0 && <span className="badge">{requests}</span>}</a>
            <a href="#profile" className={cur === "profile" ? "on" : ""}>Me</a>
          </nav>
          <a className="who" href="#profile">
            <Avatar name={profile.full_name} url={profile.avatar_url} size={32} />
            <span>{profile.full_name.split(" ")[0]}</span>
          </a>
        </div>
      </header>
      {demo && (
        <div className="banner">
          {hasSupabase
            ? "Preview only — create an account to post, follow and comment in the live database."
            : "This deploy has no database keys. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Render, then redeploy."}
        </div>
      )}
      <main>
        {name === "people" || name === "directory" || name === "mentors" ? <People {...props} query={q} setQuery={setQ} />
          : name === "person" ? <Person id={id} {...props} />
          : name === "profile" ? <Profile {...props} onSaved={() => loadProf(me)} onExitPreview={exitPreview} />
          : <CampusFeed {...props} />}
      </main>
      <nav className="dock" aria-label="Primary">
        <a href="#home" className={cur === "home" ? "on" : ""}>Home</a>
        <a href="#people" className={cur === "people" ? "on" : ""}>Friends{requests > 0 && <span className="badge">{requests}</span>}</a>
        <a href="#profile" className={cur === "profile" ? "on" : ""}>Me</a>
      </nav>
    </>
  );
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
    if (mode === "up" && !f.name.trim()) return setMsg("Add your name.");
    if (!f.email || f.pw.length < 8) return setMsg("Email and a password of at least 8 characters.");
    if (!hasSupabase || !sb) return setMsg("Database keys are missing on this deploy.");
    const origin = window.location.origin;
    if (mode === "in") {
      const { error } = await sb.auth.signInWithPassword({ email: f.email.trim(), password: f.pw });
      if (!error) return;
      if (/invalid login credentials/i.test(error.message)) {
        setMsg("No account for this email, or the password is wrong.");
        setInfo("Join first, or use a seeded campus login: priya.nair@campus.edu / Campus123!");
      } else setMsg(error.message);
    } else {
      const { data, error } = await sb.auth.signUp({
        email: f.email.trim(), password: f.pw,
        options: { data: { full_name: f.name.trim(), role: f.role }, emailRedirectTo: origin },
      });
      if (error) return setMsg(error.message);
      if (!data.session) {
        const { error: signInError } = await sb.auth.signInWithPassword({ email: f.email.trim(), password: f.pw });
        if (!signInError) return;
        setMode("in");
        setInfo("Account created. If sign-in fails, turn Confirm email off in Supabase and run confirm-users.sql.");
      }
    }
  }
  return (
    <div className="auth-page">
      <section className="auth-brand">
        <p className="kicker">Alumni Connect · the college network</p>
        <h1>Connect with people from your school.</h1>
        <p>Students, alumni and staff in one private network: feed, profiles, add friends, like and comment.</p>
      </section>
      <div className="auth-wrap">
        <form className="card auth" onSubmit={submit}>
          <h2>{mode === "in" ? "Log in" : "Join Alumni Connect"}</h2>
          {msg && <p className="err">{msg}</p>}
          {info && <p className="sm mut">{info}</p>}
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
          <button className="btn" style={{ width: "100%" }} type="submit">{mode === "in" ? "Log in" : "Join"}</button>
          <button className="btn g" style={{ width: "100%", marginTop: 8 }} type="button" onClick={onPreview}>Look around first</button>
          <p className="sm" style={{ textAlign: "center" }}>
            <a href="#" onClick={(e) => { e.preventDefault(); setMsg(""); setInfo(""); setMode(mode === "in" ? "up" : "in"); }}>
              {mode === "in" ? "New here? Join campus" : "Already in? Log in"}
            </a>
          </p>
        </form>
      </div>
    </div>
  );
}
