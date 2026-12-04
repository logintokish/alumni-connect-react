// Gives each demo user a profile photo and adds pictures to a few of their posts.
// Run after photos.sql. Usage: node scripts/seed-photos.mjs
import { createClient } from "@supabase/supabase-js";
import fs from "fs";

const env = Object.fromEntries(
  fs.readFileSync(".env", "utf8").split("\n").filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim()])
);
const people = {
  priya: { email: "priya.nair@campus.edu", photo: "https://randomuser.me/api/portraits/women/44.jpg" },
  james: { email: "james.okonkwo@campus.edu", photo: "https://randomuser.me/api/portraits/men/32.jpg" },
  elena: { email: "elena.vasquez@campus.edu", photo: "https://randomuser.me/api/portraits/women/68.jpg" },
  samir: { email: "samir.patel@campus.edu", photo: "https://randomuser.me/api/portraits/men/75.jpg" },
  aisha: { email: "aisha.rahman@campus.edu", photo: "https://randomuser.me/api/portraits/women/90.jpg" },
  tom: { email: "tom.alvarez@campus.edu", photo: "https://randomuser.me/api/portraits/men/46.jpg" },
};
const postImages = [
  ["elena", "Welcome to Alumni Connect 👋", "https://picsum.photos/id/1067/1200/700"],
  ["tom", "Free portfolio reviews: first Saturday of every month", "https://picsum.photos/id/1048/1200/700"],
  ["aisha", "Debate night: Should university be free? Wed 7pm, Main Hall", "https://picsum.photos/id/1058/1200/700"],
  ["samir", "Study group: Thursdays 6pm, library room 2B", "https://picsum.photos/id/24/1200/700"],
  ["priya", "My team is hiring two graduate engineers", "https://picsum.photos/id/0/1200/700"],
  ["elena", "Exam season check-in 💛", "https://picsum.photos/id/1015/1200/700"],
];

async function upload(sb, bucket, userId, url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`download ${url}: ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const path = `${userId}/seed-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`;
  const { error } = await sb.storage.from(bucket).upload(path, buf, { contentType: "image/jpeg" });
  if (error) throw error;
  return sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

const clients = {};
for (const [who, p] of Object.entries(people)) {
  const sb = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { data, error } = await sb.auth.signInWithPassword({ email: p.email, password: "Campus123!" });
  if (error) throw new Error(`${who}: ${error.message}`);
  clients[who] = { sb, id: data.user.id };
  const { data: prof } = await sb.from("profiles").select("avatar_url").eq("id", data.user.id).single();
  if (prof?.avatar_url) { console.log(`${who}: already has a photo`); continue; }
  const url = await upload(sb, "avatars", data.user.id, p.photo);
  const up = await sb.from("profiles").update({ avatar_url: url }).eq("id", data.user.id);
  console.log(`${who}: photo`, up.error?.message || "set");
}

for (const [who, title, src] of postImages) {
  const { sb, id } = clients[who];
  const { data: post } = await sb.from("posts").select("id,image_url").eq("author", id).eq("title", title).maybeSingle();
  if (!post) { console.log(`no post "${title}"`); continue; }
  if (post.image_url) { console.log(`"${title}": already has an image`); continue; }
  const url = await upload(sb, "post-images", id, src);
  const up = await sb.from("posts").update({ image_url: url }).eq("id", post.id);
  console.log(`"${title}":`, up.error?.message || "image added");
}
