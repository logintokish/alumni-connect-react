import { useEffect, useRef, useState } from "react";
import { sb } from "./supabase";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

// Phone photos are often larger than the 5 MB bucket limit, so scale them down to a JPEG first.
async function shrinkImage(file, maxSide) {
  if (file.type === "image/gif" || !window.createImageBitmap) return file;
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  if (scale === 1 && file.size < MAX_IMAGE_BYTES / 2) return file;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.85));
  return blob ? new File([blob], "photo.jpg", { type: "image/jpeg" }) : file;
}

export async function uploadImage(bucket, userId, file, maxSide = 1600) {
  if (!file?.type?.startsWith("image/")) throw new Error("Please choose an image (JPG, PNG, WebP or GIF).");
  const img = await shrinkImage(file, maxSide);
  if (img.size > MAX_IMAGE_BYTES) throw new Error("That image is over 5 MB. Please choose a smaller one.");
  const ext = img.type === "image/jpeg" ? "jpg" : img.type.split("/")[1];
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await sb.storage.from(bucket).upload(path, img, { contentType: img.type });
  if (error) {
    if (/bucket not found/i.test(error.message)) throw new Error("Image storage isn't set up yet. In Supabase SQL Editor run photos.sql.");
    throw error;
  }
  return sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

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

const AVATAR_BG = ["#1d3a6e", "#b8860b", "#2f7d4f", "#c0562b", "#5b3f8c", "#1f6f7a"];
export function Avatar({ name, size = 40, url }) {
  const initials = (name || "?")
    .split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const i = (name || "x").split("").reduce((n, c) => n + c.charCodeAt(0), 0) % AVATAR_BG.length;
  if (url) return <img className="avatar" src={url} alt="" style={{ width: size, height: size }} />;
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

// Reloading the same view keeps the old data on screen until the new data arrives.
export function useLoad(fn, deps) {
  const [s, setS] = useState({ loading: true });
  const [n, setN] = useState(0);
  const key = JSON.stringify(deps);
  const lastKey = useRef(key);
  useEffect(() => {
    let live = true;
    if (lastKey.current !== key) setS({ loading: true });
    lastKey.current = key;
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
