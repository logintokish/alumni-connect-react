// Sends pending friend requests between demo users so each one has something to accept.
// Run after friends.sql. Usage: node scripts/seed-requests.mjs
import { createClient } from "@supabase/supabase-js";
import fs from "fs";

const env = Object.fromEntries(
  fs.readFileSync(".env", "utf8").split("\n").filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim()])
);
const users = {
  priya: "priya.nair@campus.edu",
  james: "james.okonkwo@campus.edu",
  elena: "elena.vasquez@campus.edu",
  samir: "samir.patel@campus.edu",
  aisha: "aisha.rahman@campus.edu",
  tom: "tom.alvarez@campus.edu",
};
const requests = [["james", "aisha"], ["samir", "tom"], ["priya", "elena"], ["tom", "priya"], ["elena", "samir"], ["samir", "james"]];

const ids = {};
const clients = {};
for (const [who, email] of Object.entries(users)) {
  const sb = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { data, error } = await sb.auth.signInWithPassword({ email, password: "Campus123!" });
  if (error) throw new Error(`${who}: ${error.message}`);
  ids[who] = data.user.id;
  clients[who] = sb;
}

for (const [from, to] of requests) {
  const { error } = await clients[from].from("follows").insert({ follower: ids[from], following: ids[to] });
  console.log(`${from} → ${to}:`, error ? `skipped (${error.message})` : "request sent");
}
