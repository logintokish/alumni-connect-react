import { useEffect, useState } from "react";

const rawSchool = import.meta.env.VITE_SCHOOL_NAME || "";
export const SCHOOL = !rawSchool || /\[Your School/i.test(rawSchool) ? "your school" : rawSchool;

export const when = (d) =>
  new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
export const whenTime = (d) =>
  new Date(d).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
export const whenRel = (d) => {
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 45) return "just now";
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 604800) return `${Math.floor(s / 86400)}d`;
  return when(d);
};
export const must = ({ data, error }) => { if (error) throw error; return data; };
export const fail = (e) => alert(e.message || e);
export const isStaff = (p) => p && ["counsellor", "admin"].includes(p.role);
export const canMentor = (p) => p && ["graduate", "professor", "counsellor", "admin"].includes(p.role);
export const roleLabel = {
  student: "Student", graduate: "Graduate", professor: "Professor", counsellor: "Counsellor", admin: "Admin",
};

export function Tag({ children, gold, warn }) {
  return <span className={`tag${gold ? " gold" : ""}${warn ? " warn" : ""}`}>{children}</span>;
}

const AVATAR_BG = ["#1877f2", "#42b72a", "#f02849", "#e7a33e", "#8a3ffc", "#00a4bd"];
export function Avatar({ name, size = 40 }) {
  const initials = (name || "?")
    .split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const i = (name || "x").split("").reduce((n, c) => n + c.charCodeAt(0), 0) % AVATAR_BG.length;
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: Math.max(11, size * 0.34), background: AVATAR_BG[i] }} aria-hidden="true">
      {initials}
    </span>
  );
}

export function useHash() {
  const [v, setV] = useState(location.hash.slice(1) || "home");
  useEffect(() => {
    const f = () => setV(location.hash.slice(1) || "home");
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  return v;
}

export function useLoad(fn, deps) {
  const [s, setS] = useState({ loading: true });
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    setS({ loading: true });
    fn().then((data) => live && setS({ data }), (e) => live && setS({ error: e.message }));
    return () => { live = false; };
  }, [...deps, n]);
  return [s, () => setN((x) => x + 1)];
}

export function Wait({ s, children }) {
  if (s.error) {
    const setup = /does not exist|schema cache/i.test(s.error || "");
    return (
      <div className="card">
        <p className="err">
          {setup
            ? "This page needs a one-time database update. In Supabase → SQL Editor, run schema-additions.sql from this project, then refresh."
            : s.error}
        </p>
      </div>
    );
  }
  if (s.loading) return <p className="mut">Loading…</p>;
  return children(s.data);
}

export function Empty({ title, body }) {
  return (
    <div className="empty card">
      <p className="empty-title">{title}</p>
      {body && <p className="mut sm" style={{ margin: 0 }}>{body}</p>}
    </div>
  );
}

export function localInput(d = new Date()) {
  const t = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return t.toISOString().slice(0, 16);
}
