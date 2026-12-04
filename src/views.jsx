import { useState } from "react";
import { sb } from "./supabase";
import {
  Avatar, Empty, Tag, Wait, canMentor, fail, isStaff, localInput, must, roleLabel, useLoad, when, whenTime,
} from "./lib";
import * as demoData from "./demoData";

function previewOnly(demo) {
  if (!demo) return false;
  alert("This is sample campus data. Create an account to post, RSVP and review for real.");
  return true;
}

function excerpt(text, n = 180) {
  const t = (text || "").trim();
  return t.length > n ? `${t.slice(0, n)}…` : t;
}

function Composer({ name, placeholder, open, onOpen, onClose, children }) {
  if (!open) {
    return (
      <button type="button" className="composer" onClick={onOpen}>
        <Avatar name={name} size={42} />
        <span className="composer-ph">{placeholder}</span>
      </button>
    );
  }
  return (
    <div className="card composer-open">
      {children}
      <div className="composer-actions">
        <button type="button" className="btn g s" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}

export function Home({ me, prof, demo }) {
  const [s] = useLoad(async () => {
    const sample = { blogs: demoData.blogs.slice(0, 3), discs: demoData.discussions.slice(0, 3), events: demoData.events, people: demoData.people, jobs: demoData.jobs };
    if (demo) return sample;
    try {
    const now = new Date().toISOString();
    const [blogs, discs, events, people, jobs] = await Promise.all([
      sb.from("posts").select("id,title,body,topic,created_at,profiles(full_name,role)").eq("kind", "blog").eq("status", "approved").order("created_at", { ascending: false }).limit(3),
      sb.from("posts").select("id,title,created_at,profiles(full_name)").eq("kind", "discussion").eq("status", "approved").order("created_at", { ascending: false }).limit(3),
      sb.from("events").select("id,title,location,starts_at,event_rsvps(count)").gte("starts_at", now).order("starts_at").limit(3),
      sb.from("profiles").select("id,full_name,role,dept").eq("verified", true).neq("id", me.id).order("full_name").limit(6),
      sb.from("opportunities").select("id,title,company,kind").eq("status", "approved").order("created_at", { ascending: false }).limit(3),
    ]);
    return demoData.fillIfEmpty({
      blogs: must(blogs), discs: must(discs),
      events: events.error && /does not exist|schema cache/i.test(events.error.message) ? [] : must(events),
      people: must(people),
      jobs: jobs.error && /does not exist|schema cache/i.test(jobs.error.message) ? [] : must(jobs),
    }, sample);
    } catch {
      return sample;
    }
  }, [me.id, demo]);

  return (
    <>
      <section className="hero">
        <p className="kicker">welcome back</p>
        <h1>{((prof.full_name || "hey").split(" ")[0].length > 1 ? (prof.full_name || "hey").split(" ")[0] : "hey")}.</h1>
        <p>
          {prof.verified
            ? "Catch up, ask the awkward questions, find a mentor, pull up to the next thing."
            : "Look around. Posting unlocks once counselling confirms you actually go here."}
        </p>
        <div className="stats">
          <a className="stat" href="#blogs"><b>Stories</b><span>The version they don’t put in the brochure</span></a>
          <a className="stat" href="#mentors"><b>Mentors</b><span>Someone a few years ahead</span></a>
          <a className="stat" href="#events"><b>Events</b><span>Show up IRL</span></a>
        </div>
      </section>
      <Wait s={s}>{({ blogs, discs, events, people, jobs }) => (
        <div className="grid cols-2">
          <div>
            <div className="section-head"><h2>Latest stories</h2><a href="#blogs">See all</a></div>
            {blogs.length ? blogs.map((p) => (
              <article key={p.id} className="card accent">
                <div className="sm mut">{p.profiles?.full_name} · {when(p.created_at)}</div>
                <h3 style={{ margin: "6px 0" }}><a href={`#post-${p.id}`} style={{ textDecoration: "none" }}>{p.title}</a></h3>
                <p className="mut sm" style={{ margin: 0 }}>{excerpt(p.body)}</p>
              </article>
            )) : <Empty title="No blogs yet" body="Be the first to write about college life." />}
            <div className="section-head"><h2>Open discussions</h2><a href="#discussions">All threads</a></div>
            {discs.length ? discs.map((p) => (
              <div key={p.id} className="card sm"><a href={`#post-${p.id}`}>{p.title}</a> <span className="mut">· {p.profiles?.full_name}</span></div>
            )) : <p className="mut sm">No questions yet.</p>}
          </div>
          <div>
            <div className="section-head"><h2>Coming up</h2><a href="#events">All events</a></div>
            {events.length ? events.map((e) => (
              <div key={e.id} className="card">
                <div className="sm kicker" style={{ margin: 0 }}>{whenTime(e.starts_at)}</div>
                <h3 style={{ margin: "4px 0" }}>{e.title}</h3>
                <p className="sm mut" style={{ margin: 0 }}>{e.location || "Location to follow"} · {e.event_rsvps?.[0]?.count || 0} going</p>
              </div>
            )) : <Empty title="No upcoming events" body="The counselling team will post gatherings here." />}
            <div className="section-head"><h2>Open roles</h2><a href="#jobs">Jobs board</a></div>
            {jobs.length ? jobs.map((j) => (
              <div key={j.id} className="card sm"><Tag>{j.kind}</Tag> <strong>{j.title}</strong> {j.company && <span className="mut">· {j.company}</span>}</div>
            )) : <p className="mut sm">No roles posted yet.</p>}
            <div className="section-head"><h2>People</h2><a href="#directory">Directory</a></div>
            {people.slice(0, 4).map((u) => (
              <a key={u.id} href={`#person-${u.id}`} className="card person person-link" style={{ padding: 12 }}>
                <Avatar name={u.full_name} size={36} />
                <div className="body sm"><strong>{u.full_name}</strong> <Tag>{roleLabel[u.role] || u.role}</Tag><div className="mut">{u.dept}</div></div>
              </a>
            ))}
          </div>
        </div>
      )}</Wait>
    </>
  );
}

export function Feed({ kind, me, prof, demo }) {
  const blog = kind === "blog";
  const [s, reload] = useLoad(async () => {
    const sample = { ok: kind === "blog" ? demoData.blogs : demoData.discussions, mine: [] };
    if (demo) return sample;
    try {
    const [ok, mine] = await Promise.all([
      sb.from("posts").select("id,title,body,topic,created_at,author,profiles(full_name,role),replies(count)").eq("kind", kind).eq("status", "approved").order("created_at", { ascending: false }),
      sb.from("posts").select("id,title,status").eq("kind", kind).eq("author", me.id).neq("status", "approved"),
    ]);
    return demoData.fillIfEmpty({ ok: must(ok), mine: must(mine) }, sample, ["ok"]);
    } catch {
      return sample;
    }
  }, [kind, demo]);
  const [f, setF] = useState({ title: "", topic: "", body: "" });
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState("all");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function send() {
    if (!f.title.trim() || !f.body.trim()) return alert("Add a title and some text.");
    if (previewOnly(demo)) return;
    const { error } = await sb.from("posts").insert({ kind, title: f.title.trim(), body: f.body.trim(), topic: f.topic.trim() || null });
    if (error) return fail(error);
    setF({ title: "", topic: "", body: "" }); setOpen(false); reload();
  }
  return (
    <>
      <p className="kicker">{blog ? "stories" : "talk"}</p>
      <h1>{blog ? "What it was actually like." : "Ask the room."}</h1>
      <p className="lead">{blog ? "The honest version of after-school. Not the brochure." : "Courses, applications, money, housing. Counselling reads it before it goes up."}</p>
      <Composer name={prof.full_name} placeholder={blog ? "Write a story…" : "Ask a question…"} open={open} onOpen={() => setOpen(true)} onClose={() => setOpen(false)}>
        <h3>{blog ? "Write a post" : "Ask a question"}</h3>
        <label className="lbl" htmlFor={`${kind}-title`}>Title</label>
        <input id={`${kind}-title`} value={f.title} onChange={set("title")} />
        <label className="lbl" htmlFor={`${kind}-topic`}>Topic</label>
        <input id={`${kind}-topic`} placeholder="Careers, housing, applications…" value={f.topic} onChange={set("topic")} />
        <label className="lbl" htmlFor={`${kind}-body`}>{blog ? "Your story" : "Details"}</label>
        <textarea id={`${kind}-body`} rows="4" value={f.body} onChange={set("body")} />
        <button className="btn" disabled={!prof.verified} onClick={send}>Send for review</button>{" "}
        <span className="sm mut">Reviewed before it appears.</span>
      </Composer>
      <Wait s={s}>{({ ok, mine }) => {
        const topics = ["all", ...new Set(ok.map((p) => p.topic).filter(Boolean))];
        const list = topic === "all" ? ok : ok.filter((p) => p.topic === topic);
        return (
          <>
            {mine.length > 0 && <>
              <h2 style={{ margin: "18px 0 10px" }}>Your submissions</h2>
              {mine.map((p) => <div key={p.id} className="card sm"><Tag warn={p.status === "pending"}>{p.status}</Tag> <strong>{p.title}</strong></div>)}
            </>}
            {topics.length > 2 && (
              <div className="filters" role="tablist" aria-label="Topics">
                {topics.map((t) => (
                  <button key={t} className={`chip${topic === t ? " on" : ""}`} onClick={() => setTopic(t)}>{t === "all" ? "All topics" : t}</button>
                ))}
              </div>
            )}
            {list.length ? list.map((p) => (
              <article key={p.id} className="card accent person">
                <Avatar name={p.profiles?.full_name} />
                <div className="body">
                  <div className="sm">{p.author ? <a href={`#person-${p.author}`} className="person-link"><strong>{p.profiles?.full_name}</strong></a> : <strong>{p.profiles?.full_name}</strong>} <Tag>{roleLabel[p.profiles?.role] || p.profiles?.role}</Tag> <span className="mut">{p.topic} · {when(p.created_at)}</span></div>
                  <h3 style={{ margin: "6px 0" }}><a href={`#post-${p.id}`} style={{ textDecoration: "none" }}>{p.title}</a></h3>
                  <p className="mut" style={{ margin: 0 }}>{excerpt(p.body, 220)}</p>
                  <p className="sm mut" style={{ margin: "8px 0 0" }}>{p.replies?.[0]?.count || 0} replies</p>
                </div>
              </article>
            )) : <Empty title="Nothing here yet" body="Be the first to post." />}
          </>
        );
      }}</Wait>
    </>
  );
}

export function Post({ id, me, prof, demo }) {
  const [s, reload] = useLoad(async () => {
    const sample = demoData.allPosts().find((p) => String(p.id) === String(id));
    if (demo || sample) {
      if (!sample) throw new Error("Post not found.");
      return { p: sample, r: demoData.replies[id] || [] };
    }
    const [p, r] = await Promise.all([
      sb.from("posts").select("*,profiles(full_name,role)").eq("id", id).single(),
      sb.from("replies").select("*,profiles(full_name,role)").eq("post_id", id).order("created_at"),
    ]);
    if (p.error && sample) return { p: sample, r: demoData.replies[id] || [] };
    return { p: must(p), r: must(r) };
  }, [id, demo]);
  const [body, setBody] = useState("");
  async function reply() {
    if (!body.trim()) return;
    if (previewOnly(demo)) return;
    const { error } = await sb.from("replies").insert({ post_id: Number(id), body: body.trim() });
    if (error) return fail(error);
    setBody(""); reload();
  }
  async function del(rid) {
    const { error } = await sb.from("replies").delete().eq("id", rid);
    error ? fail(error) : reload();
  }
  return (
    <Wait s={s}>{({ p, r }) => <>
      <a href={p.kind === "blog" ? "#blogs" : "#discussions"}>← Back</a>
      <article className="card accent" style={{ marginTop: 12 }}>
        <div className="person">
          <Avatar name={p.profiles?.full_name} size={48} />
          <div className="body">
            <div className="sm"><strong>{p.profiles?.full_name}</strong> <Tag>{roleLabel[p.profiles?.role] || p.profiles?.role}</Tag> <span className="mut">{when(p.created_at)}</span></div>
            <h1 style={{ fontSize: 28, margin: "8px 0" }}>{p.title}</h1>
          </div>
        </div>
        <p style={{ whiteSpace: "pre-wrap", marginBottom: 0 }}>{p.body}</p>
      </article>
      <h2 style={{ margin: "8px 0 12px" }}>Replies</h2>
      {r.length ? r.map((y) => (
        <div key={y.id} className="card">
          <div className="sm row sp">
            <span className="row"><Avatar name={y.profiles?.full_name} size={28} /><span><strong>{y.profiles?.full_name}</strong> <Tag>{roleLabel[y.profiles?.role] || y.profiles?.role}</Tag> <span className="mut">{when(y.created_at)}</span></span></span>
            {(y.author === me.id || isStaff(prof)) && <button className="btn g s" onClick={() => del(y.id)}>Delete</button>}
          </div>
          <p style={{ margin: "8px 0 0", whiteSpace: "pre-wrap" }}>{y.body}</p>
        </div>
      )) : <p className="mut sm">No replies yet.</p>}
      <label className="lbl" htmlFor="reply">Write a reply</label>
      <textarea id="reply" rows="3" value={body} onChange={(e) => setBody(e.target.value)} />
      <button className="btn" disabled={!prof.verified} onClick={reply}>Post reply</button>
    </>}</Wait>
  );
}

function FollowButton({ me, them, following, demo, onDone }) {
  const [busy, setBusy] = useState(false);
  async function toggle() {
    if (previewOnly(demo)) return;
    setBusy(true);
    const { error } = following
      ? await sb.from("follows").delete().eq("follower", me.id).eq("following", them)
      : await sb.from("follows").insert({ follower: me.id, following: them });
    setBusy(false);
    if (error) {
      if (/does not exist|schema cache/i.test(error.message || "")) {
        return fail(new Error("In Supabase → SQL Editor, run schema-additions.sql so people can follow each other."));
      }
      return fail(error);
    }
    onDone();
  }
  return (
    <button className={`btn s${following ? " g" : ""}`} disabled={busy || them === me.id} onClick={toggle}>
      {following ? "Following" : "Follow"}
    </button>
  );
}

function RequestForm({ to, onDone, disabled, demo }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  async function send() {
    if (!message.trim()) return;
    if (previewOnly(demo)) return;
    const { error } = await sb.from("mentor_requests").insert({ to_user: to, message: message.trim() });
    if (error) return fail(error);
    setOpen(false); setMessage(""); onDone();
  }
  if (!open) return <button className="btn s" disabled={disabled} onClick={() => setOpen(true)}>Ask for guidance</button>;
  return (
    <div className="ask-form">
      <textarea rows="3" placeholder="What would you like help with?" value={message} onChange={(e) => setMessage(e.target.value)} />
      <button className="btn s" onClick={send}>Send request</button>{" "}
      <button className="btn g s" onClick={() => setOpen(false)}>Cancel</button>
    </div>
  );
}

export function Mentors({ me, prof, demo }) {
  const [s, reload] = useLoad(async () => {
    const mentors = demoData.people.filter((u) => ["graduate", "professor", "counsellor", "admin"].includes(u.role) && u.id !== me.id);
    const sample = { m: mentors, inbox: demoData.inbox, sentTo: {} };
    if (demo) return sample;
    const [m, inbox, sent] = await Promise.all([
      sb.from("profiles").select("id,full_name,role,dept,bio,interests").in("role", ["graduate", "professor", "counsellor", "admin"]).eq("verified", true).neq("id", me.id),
      sb.from("mentor_requests").select("id,message,status,profiles!mentor_requests_from_user_fkey(full_name)").eq("to_user", me.id).order("created_at", { ascending: false }),
      sb.from("mentor_requests").select("to_user,status").eq("from_user", me.id),
    ]);
    return demoData.fillIfEmpty({ m: must(m), inbox: must(inbox), sentTo: Object.fromEntries(must(sent).map((x) => [x.to_user, x.status])) }, sample, ["m"]);
  }, [demo]);
  async function answer(id, status) {
    if (previewOnly(demo)) return;
    const { error } = await sb.from("mentor_requests").update({ status }).eq("id", id);
    error ? fail(error) : reload();
  }
  return (
    <>
      <p className="kicker">mentors</p>
      <h1>Someone a few years ahead.</h1>
      <p className="lead">Ask a grad, professor or counsellor. They see your note and can say yes or not now.</p>
      <Wait s={s}>{({ m, inbox, sentTo }) => <>
        {inbox.length > 0 && <>
          <h2 style={{ margin: "8px 0 10px" }}>Requests to you</h2>
          {inbox.map((q) => (
            <div key={q.id} className="card">
              <strong>{q.profiles?.full_name}</strong> <Tag gold={q.status === "accepted"} warn={q.status === "pending"}>{q.status}</Tag>
              <p className="sm" style={{ margin: "6px 0" }}>{q.message}</p>
              {q.status === "pending" && <>
                <button className="btn s" onClick={() => answer(q.id, "accepted")}>Accept</button>{" "}
                <button className="btn g s" onClick={() => answer(q.id, "declined")}>Decline</button>
              </>}
            </div>
          ))}
        </>}
        <h2 style={{ margin: "8px 0 10px" }}>Find someone to talk to</h2>
        {m.length ? m.map((u) => (
          <div key={u.id} className="card person">
            <Avatar name={u.full_name} size={48} />
            <div className="body">
              <div className="row sp">
                <span><strong>{u.full_name}</strong> <Tag>{roleLabel[u.role] || u.role}</Tag></span>
                {sentTo[u.id] ? <Tag gold={sentTo[u.id] === "accepted"}>{sentTo[u.id]}</Tag> : <RequestForm to={u.id} demo={demo} disabled={!prof.verified} onDone={reload} />}
              </div>
              <p className="sm mut" style={{ margin: "6px 0 0" }}>{[u.dept, u.bio, (u.interests || []).join(", ")].filter(Boolean).join(" · ") || "No profile details yet."}</p>
            </div>
          </div>
        )) : <Empty title="No verified mentors yet" body="Graduates and staff will appear here once they are verified." />}
      </>}</Wait>
    </>
  );
}

export function Directory({ me, prof, demo }) {
  const [s, reload] = useLoad(async () => {
    const sample = { people: demoData.people.filter((u) => u.id !== me.id), sentTo: {}, following: new Set(demoData.follows) };
    if (demo) return sample;
    const [people, sent, fol] = await Promise.all([
      sb.from("profiles").select("id,full_name,role,dept,bio,interests,verified").neq("id", me.id).order("full_name"),
      sb.from("mentor_requests").select("to_user,status").eq("from_user", me.id),
      sb.from("follows").select("following").eq("follower", me.id),
    ]);
    const following = fol.error ? new Set() : new Set(must(fol).map((x) => x.following));
    return demoData.fillIfEmpty({
      people: must(people),
      sentTo: Object.fromEntries(must(sent).map((x) => [x.to_user, x.status])),
      following,
    }, sample, ["people"]);
  }, [demo, me.id]);
  const [q, setQ] = useState("");
  const [role, setRole] = useState("all");
  return (
    <>
      <p className="kicker">people</p>
      <h1>Your year, plus the ones who left.</h1>
      <p className="lead">Follow anyone. Open a person to see their stories and guidance books.</p>
      <div className="row" style={{ marginBottom: 14 }}>
        <input style={{ margin: 0, flex: 1 }} placeholder="Search names, departments, interests" aria-label="Search directory" value={q} onChange={(e) => setQ(e.target.value)} />
        <select style={{ margin: 0, width: "auto" }} aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="all">All roles</option>
          {Object.entries(roleLabel).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </div>
      <Wait s={s}>{({ people, sentTo, following }) => {
        const needle = q.trim().toLowerCase();
        const list = people.filter((u) => {
          if (role !== "all" && u.role !== role) return false;
          if (!needle) return true;
          const hay = [u.full_name, u.dept, u.bio, ...(u.interests || [])].join(" ").toLowerCase();
          return hay.includes(needle);
        });
        return list.length ? list.map((u) => (
          <div key={u.id} className="card person">
            <Avatar name={u.full_name} size={48} />
            <div className="body">
              <div className="row sp">
                <a href={`#person-${u.id}`} className="person-link">
                  <strong>{u.full_name}</strong> <Tag>{roleLabel[u.role] || u.role}</Tag>
                </a>
                <div className="row">
                  <FollowButton me={me} them={u.id} following={following.has(u.id)} demo={demo} onDone={reload} />
                  {canMentor(u) && (sentTo[u.id] ? <Tag>{sentTo[u.id]}</Tag> : <RequestForm to={u.id} demo={demo} disabled={!prof.verified} onDone={reload} />)}
                </div>
              </div>
              <p className="sm mut" style={{ margin: "6px 0 0" }}>{[u.dept, u.bio, (u.interests || []).join(", ")].filter(Boolean).join(" · ") || "No details yet."}</p>
            </div>
          </div>
        )) : <Empty title="No one matches" body="Try another search, or wait until more people join." />;
      }}</Wait>
    </>
  );
}

export function Person({ id, me, prof, demo }) {
  const [s, reload] = useLoad(async () => {
    const samplePerson = demoData.people.find((p) => String(p.id) === String(id));
    if (demo) {
      if (!samplePerson) throw new Error("Person not found.");
      return {
        person: samplePerson,
        posts: demoData.allPosts().filter((p) => p.profiles?.full_name === samplePerson.full_name),
        guides: demoData.resources.filter((r) => r.author === id || r.profiles?.full_name === samplePerson.full_name),
        following: demoData.follows.includes(id),
      };
    }
    const [person, posts, guides, fol] = await Promise.all([
      sb.from("profiles").select("*").eq("id", id).maybeSingle(),
      sb.from("posts").select("id,kind,title,body,topic,created_at").eq("author", id).eq("status", "approved").order("created_at", { ascending: false }),
      sb.from("resources").select("*").eq("author", id).order("created_at", { ascending: false }),
      sb.from("follows").select("following").eq("follower", me.id).eq("following", id),
    ]);
    if (person.error) throw person.error;
    if (!person.data) throw new Error("Person not found.");
    const following = fol.error ? false : must(fol).length > 0;
    const postList = posts.error ? [] : must(posts);
    const guideList = guides.error ? [] : must(guides);
    return { person: person.data, posts: postList, guides: guideList, following };
  }, [id, demo, me.id]);
  return (
    <Wait s={s}>{({ person, posts, guides, following }) => (
      <>
        <p className="kicker">people</p>
        <a href="#directory">← People</a>
        <div className="card person" style={{ marginTop: 12 }}>
          <Avatar name={person.full_name} size={64} />
          <div className="body">
            <div className="row sp">
              <div>
                <h1 style={{ fontSize: 32 }}>{person.full_name}</h1>
                <p className="sm" style={{ margin: "6px 0 0" }}>
                  <Tag>{roleLabel[person.role] || person.role}</Tag>
                  {person.verified && <Tag gold>verified</Tag>}
                </p>
              </div>
              {person.id !== me.id && (
                <div className="row">
                  <FollowButton me={me} them={person.id} following={following} demo={demo} onDone={reload} />
                  {canMentor(person) && <RequestForm to={person.id} demo={demo} disabled={!prof.verified} onDone={reload} />}
                </div>
              )}
            </div>
            <p className="sm mut" style={{ margin: "10px 0 0" }}>{[person.dept, person.bio, (person.interests || []).join(", ")].filter(Boolean).join(" · ") || "No details yet."}</p>
          </div>
        </div>
        <div className="section-head"><h2>Stories and posts</h2></div>
        {posts.length ? posts.map((p) => (
          <article key={p.id} className="card accent">
            <div className="sm mut">{p.kind} · {when(p.created_at)}</div>
            <h3 style={{ margin: "6px 0" }}><a href={`#post-${p.id}`}>{p.title}</a></h3>
            <p className="mut sm" style={{ margin: 0 }}>{excerpt(p.body)}</p>
          </article>
        )) : <Empty title="No posts yet" body="When they publish a story or question, it will land here." />}
        <div className="section-head"><h2>Guidance books</h2></div>
        {guides.length ? guides.map((r) => (
          <div key={r.id} className="card">
            <Tag>{r.topic || "General"}</Tag>
            <h3 style={{ margin: "6px 0 4px" }}>{r.title}</h3>
            <p className="sm mut" style={{ margin: "0 0 8px" }}>{r.description}</p>
            {/^https?:\/\//.test(r.url || "") && <a className="sm" href={r.url} target="_blank" rel="noopener noreferrer">Open guide</a>}
          </div>
        )) : <Empty title="No guidance books yet" body="Checklists, reading lists and books they share will show here." />}
      </>
    )}</Wait>
  );
}

export function Events({ me, prof, demo }) {
  const [s, reload] = useLoad(async () => {
    const sample = { ev: demoData.events, going: new Set() };
    if (demo) return sample;
    try {
      const [ev, mine] = await Promise.all([
        sb.from("events").select("*,event_rsvps(count)").order("starts_at"),
        sb.from("event_rsvps").select("event_id").eq("user_id", me.id),
      ]);
      const live = { ev: must(ev), going: new Set(must(mine).map((x) => x.event_id)) };
      return live.ev.length ? live : sample;
    } catch {
      return sample;
    }
  }, [demo]);
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1); tomorrow.setHours(18, 0, 0, 0);
  const [f, setF] = useState({ title: "", location: "", description: "", starts_at: localInput(tomorrow) });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function add() {
    if (!f.title.trim() || !f.starts_at) return alert("Add a title and a date.");
    if (previewOnly(demo)) return;
    const { error } = await sb.from("events").insert({
      title: f.title.trim(), location: f.location.trim() || null, description: f.description.trim() || null,
      starts_at: new Date(f.starts_at).toISOString(),
    });
    if (error) return fail(error);
    setF({ title: "", location: "", description: "", starts_at: localInput(tomorrow) }); reload();
  }
  async function rsvp(id, on) {
    if (previewOnly(demo)) return;
    const { error } = on
      ? await sb.from("event_rsvps").delete().eq("event_id", id).eq("user_id", me.id)
      : await sb.from("event_rsvps").insert({ event_id: id });
    error ? fail(error) : reload();
  }
  async function del(id) {
    if (previewOnly(demo)) return;
    if (!confirm("Delete this event?")) return;
    const { error } = await sb.from("events").delete().eq("id", id);
    error ? fail(error) : reload();
  }
  const now = Date.now();
  return (
    <>
      <p className="kicker">events</p>
      <h1>Pull up.</h1>
      <p className="lead">Talks, dinners, drop-ins. RSVP so they know you’re coming.</p>
      {isStaff(prof) && (
        <div className="card">
          <h3>Add an event</h3>
          <label className="lbl" htmlFor="ev-title">Title</label>
          <input id="ev-title" value={f.title} onChange={set("title")} />
          <div className="grid cols-2">
            <div>
              <label className="lbl" htmlFor="ev-when">Date and time</label>
              <input id="ev-when" type="datetime-local" value={f.starts_at} onChange={set("starts_at")} />
            </div>
            <div>
              <label className="lbl" htmlFor="ev-loc">Location</label>
              <input id="ev-loc" placeholder="Hall, Zoom link…" value={f.location} onChange={set("location")} />
            </div>
          </div>
          <label className="lbl" htmlFor="ev-body">Details</label>
          <textarea id="ev-body" rows="2" value={f.description} onChange={set("description")} />
          <button className="btn" onClick={add}>Publish event</button>
        </div>
      )}
      <Wait s={s}>{({ ev, going }) => {
        const up = ev.filter((e) => new Date(e.starts_at).getTime() >= now);
        const past = ev.filter((e) => new Date(e.starts_at).getTime() < now);
        const block = (list, pastBlock) => list.length ? list.map((e) => (
          <div key={e.id} className="card accent">
            <div className="row sp">
              <div>
                <div className="sm kicker" style={{ margin: 0 }}>{whenTime(e.starts_at)}</div>
                <h3 style={{ margin: "4px 0" }}>{e.title}</h3>
              </div>
              <Tag>{e.event_rsvps?.[0]?.count || 0} going</Tag>
            </div>
            {e.location && <p className="sm mut" style={{ margin: "4px 0" }}>{e.location}</p>}
            {e.description && <p style={{ whiteSpace: "pre-wrap", margin: "6px 0 10px" }}>{e.description}</p>}
            <div className="row">
              {!pastBlock && (
                going.has(e.id)
                  ? <button className="btn g s" disabled={!prof.verified} onClick={() => rsvp(e.id, true)}>Cancel RSVP</button>
                  : <button className="btn s" disabled={!prof.verified} onClick={() => rsvp(e.id, false)}>I will be there</button>
              )}
              {isStaff(prof) && <button className="btn g s" onClick={() => del(e.id)}>Delete</button>}
            </div>
          </div>
        )) : <Empty title={pastBlock ? "No past events" : "Nothing scheduled"} body={pastBlock ? "" : "Staff can add gatherings from this page."} />;
        return <>
          <h2 style={{ margin: "8px 0 10px" }}>Upcoming</h2>
          {block(up, false)}
          {past.length > 0 && <><h2 style={{ margin: "18px 0 10px" }}>Past</h2>{block(past, true)}</>}
        </>;
      }}</Wait>
    </>
  );
}

export function Opportunities({ me, prof, demo }) {
  const [s, reload] = useLoad(async () => {
    const sample = { ok: demoData.jobs, mine: [] };
    if (demo) return sample;
    try {
      const [ok, mine] = await Promise.all([
        sb.from("opportunities").select("*,profiles(full_name,role)").eq("status", "approved").order("created_at", { ascending: false }),
        sb.from("opportunities").select("id,title,status").eq("author", me.id).neq("status", "approved"),
      ]);
      return demoData.fillIfEmpty({ ok: must(ok), mine: must(mine) }, sample, ["ok"]);
    } catch {
      return sample;
    }
  }, [demo]);
  const [f, setF] = useState({ title: "", company: "", kind: "job", url: "", description: "" });
  const [open, setOpen] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function add() {
    if (!f.title.trim() || !f.description.trim()) return alert("Add a title and a short description.");
    if (previewOnly(demo)) return;
    const { error } = await sb.from("opportunities").insert({
      title: f.title.trim(), company: f.company.trim() || null, kind: f.kind,
      url: f.url.trim() || null, description: f.description.trim(),
      status: isStaff(prof) ? "approved" : "pending",
    });
    if (error) return fail(error);
    setF({ title: "", company: "", kind: "job", url: "", description: "" }); setOpen(false); reload();
  }
  return (
    <>
      <p className="kicker">jobs</p>
      <h1>Work that isn’t a cold email.</h1>
      <p className="lead">Openings from people here. Student posts get a once-over first.</p>
      <Composer name={prof.full_name} placeholder="Share an opening…" open={open} onOpen={() => setOpen(true)} onClose={() => setOpen(false)}>
        <h3>Share an opening</h3>
        <label className="lbl" htmlFor="job-title">Title</label>
        <input id="job-title" value={f.title} onChange={set("title")} />
        <div className="grid cols-2">
          <div>
            <label className="lbl" htmlFor="job-co">Company or lab</label>
            <input id="job-co" value={f.company} onChange={set("company")} />
          </div>
          <div>
            <label className="lbl" htmlFor="job-kind">Type</label>
            <select id="job-kind" value={f.kind} onChange={set("kind")}>
              <option value="job">Job</option>
              <option value="internship">Internship</option>
              <option value="other">Other</option>
            </select>
          </div>
        </div>
        <label className="lbl" htmlFor="job-url">Link (optional)</label>
        <input id="job-url" placeholder="https://" value={f.url} onChange={set("url")} />
        <label className="lbl" htmlFor="job-body">Description</label>
        <textarea id="job-body" rows="3" value={f.description} onChange={set("description")} />
        <button className="btn" disabled={!prof.verified} onClick={add}>{isStaff(prof) ? "Publish" : "Send for review"}</button>
      </Composer>
      <Wait s={s}>{({ ok, mine }) => <>
        {mine.map((p) => <div key={p.id} className="card sm"><Tag warn={p.status === "pending"}>{p.status}</Tag> <strong>{p.title}</strong></div>)}
        {ok.length ? ok.map((j) => (
          <article key={j.id} className="card accent">
            <div className="sm"><Tag gold>{j.kind}</Tag> {j.company && <strong>{j.company}</strong>} <span className="mut">· {j.profiles?.full_name} · {when(j.created_at)}</span></div>
            <h3 style={{ margin: "6px 0" }}>{j.title}</h3>
            <p style={{ whiteSpace: "pre-wrap", margin: "0 0 8px" }}>{j.description}</p>
            {/^https?:\/\//.test(j.url || "") && <a className="sm" href={j.url} target="_blank" rel="noopener noreferrer">Open listing</a>}
          </article>
        )) : <Empty title="No openings yet" body="Share a role from your lab, firm or summer programme." />}
      </>}</Wait>
    </>
  );
}

export function Resources({ me, prof, demo }) {
  const [s, reload] = useLoad(async () => {
    if (demo) return demoData.resources;
    try {
      const q = await sb.from("resources").select("*,profiles(full_name,role)").order("created_at", { ascending: false });
      const list = q.error && /schema cache|author|profiles/i.test(q.error.message || "")
        ? must(await sb.from("resources").select("*").order("created_at", { ascending: false }))
        : must(q);
      return list.length ? list : demoData.resources;
    } catch {
      return demoData.resources;
    }
  }, [demo]);
  const [f, setF] = useState({ title: "", topic: "", url: "", description: "" });
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function add() {
    if (!f.title.trim()) return;
    if (previewOnly(demo)) return;
    const { error } = await sb.from("resources").insert({
      title: f.title.trim(),
      topic: f.topic.trim() || null,
      url: f.url.trim() || null,
      description: f.description.trim() || null,
      author: me.id,
    });
    if (error) {
      if (/does not exist|schema cache|author/i.test(error.message || "")) {
        return fail(new Error("In Supabase → SQL Editor, run schema-additions.sql so people can publish guidance books."));
      }
      return fail(error);
    }
    setF({ title: "", topic: "", url: "", description: "" }); setOpen(false); reload();
  }
  async function del(id) {
    if (!confirm("Delete this guide?")) return;
    const { error } = await sb.from("resources").delete().eq("id", id);
    error ? fail(error) : reload();
  }
  return (
    <>
      <p className="kicker">guides</p>
      <h1>The useful stuff.</h1>
      <p className="lead">Checklists, books and notes from people here. Yours stay on your profile.</p>
      <Composer name={prof.full_name} placeholder="Share a guidance book or checklist…" open={open} onOpen={() => setOpen(true)} onClose={() => setOpen(false)}>
        <h3>Share a guide</h3>
        <input placeholder="Title" aria-label="Title" value={f.title} onChange={set("title")} />
        <input placeholder="Topic" aria-label="Topic" value={f.topic} onChange={set("topic")} />
        <input placeholder="https://" aria-label="Link" value={f.url} onChange={set("url")} />
        <textarea rows="2" placeholder="Short description" aria-label="Description" value={f.description} onChange={set("description")} />
        <button className="btn" disabled={!prof.verified} onClick={add}>Publish guide</button>
      </Composer>
      <input placeholder="Search guides" aria-label="Search guides" value={q} onChange={(e) => setQ(e.target.value)} />
      <Wait s={s}>{(list) => {
        const needle = q.trim().toLowerCase();
        const shown = list.filter((r) => !needle || [r.title, r.topic, r.description, r.profiles?.full_name].join(" ").toLowerCase().includes(needle));
        return shown.length ? shown.map((r) => (
          <div key={r.id} className="card">
            <div className="row sp">
              <Tag>{r.topic || "General"}</Tag>
              {(isStaff(prof) || r.author === me.id) && <button className="btn g s" onClick={() => del(r.id)}>Delete</button>}
            </div>
            <h3 style={{ margin: "6px 0 4px" }}>{r.title}</h3>
            <p className="sm mut" style={{ margin: "0 0 8px" }}>{r.description}</p>
            <div className="row sp">
              {r.author && r.profiles?.full_name
                ? <a className="sm" href={`#person-${r.author}`}>{r.profiles.full_name}</a>
                : <span className="sm mut">Campus guide</span>}
              {/^https?:\/\//.test(r.url || "") && <a className="sm" href={r.url} target="_blank" rel="noopener noreferrer">Open guide</a>}
            </div>
          </div>
        )) : <Empty title="No guides yet" body="Share a checklist, book or link. It will also show on your profile." />;
      }}</Wait>
    </>
  );
}

export function Review({ prof, demo }) {
  const [s, reload] = useLoad(async () => {
    if (!isStaff(prof)) return null;
    const sample = { p: demoData.pendingPosts, u: demoData.pendingPeople, j: demoData.pendingJobs };
    if (demo) return sample;
    const [p, u, j] = await Promise.all([
      sb.from("posts").select("id,kind,title,body,profiles(full_name)").eq("status", "pending").order("created_at"),
      sb.from("profiles").select("id,full_name,role,dept").eq("verified", false),
      sb.from("opportunities").select("id,title,company,kind,description,profiles(full_name)").eq("status", "pending").order("created_at"),
    ]);
    const live = { p: must(p), u: must(u), j: j.error && /does not exist|schema cache/i.test(j.error.message) ? [] : must(j) };
    if (!live.p.length && !live.u.length && !live.j.length) return sample;
    return live;
  }, [demo]);
  async function setStatus(table, id, status) {
    if (previewOnly(demo)) return;
    const { error } = await sb.from(table).update({ status }).eq("id", id);
    error ? fail(error) : reload();
  }
  async function verify(uid) {
    if (previewOnly(demo)) return;
    const { error } = await sb.rpc("set_verified", { uid, v: true });
    error ? fail(error) : reload();
  }
  return (
    <>
      <p className="kicker">staff</p>
      <h1>The queue.</h1>
      <p className="lead">Verify people. Approve stories and jobs before they go live.</p>
      <Wait s={s}>{(d) => !d ? <p>This page is for the counselling team.</p> : <>
        <h2 style={{ margin: "8px 0 8px" }}>Accounts waiting</h2>
        {d.u.length ? d.u.map((x) => (
          <div key={x.id} className="card row sp">
            <span className="row"><Avatar name={x.full_name} size={36} /><span><strong>{x.full_name}</strong> <Tag>{roleLabel[x.role] || x.role}</Tag><div className="sm mut">{x.dept}</div></span></span>
            <button className="btn s" onClick={() => verify(x.id)}>Verify</button>
          </div>
        )) : <p className="mut sm">No one is waiting.</p>}
        <h2 style={{ margin: "18px 0 8px" }}>Posts waiting</h2>
        {d.p.length ? d.p.map((x) => (
          <div key={x.id} className="card">
            <span className="sm mut">{x.kind} by {x.profiles?.full_name}</span>
            <h3>{x.title}</h3>
            <p className="sm" style={{ whiteSpace: "pre-wrap" }}>{x.body}</p>
            <button className="btn s" onClick={() => setStatus("posts", x.id, "approved")}>Approve</button>{" "}
            <button className="btn g s" onClick={() => setStatus("posts", x.id, "rejected")}>Reject</button>
          </div>
        )) : <p className="mut sm">Nothing to review.</p>}
        <h2 style={{ margin: "18px 0 8px" }}>Job listings waiting</h2>
        {d.j.length ? d.j.map((x) => (
          <div key={x.id} className="card">
            <span className="sm mut">{x.kind} {x.company && `· ${x.company}`} · {x.profiles?.full_name}</span>
            <h3>{x.title}</h3>
            <p className="sm" style={{ whiteSpace: "pre-wrap" }}>{x.description}</p>
            <button className="btn s" onClick={() => setStatus("opportunities", x.id, "approved")}>Approve</button>{" "}
            <button className="btn g s" onClick={() => setStatus("opportunities", x.id, "rejected")}>Reject</button>
          </div>
        )) : <p className="mut sm">No listings waiting.</p>}
      </>}</Wait>
    </>
  );
}

export function Profile({ me, prof, onSaved, demo, onExitPreview }) {
  const [f, setF] = useState({ full_name: prof.full_name || "", dept: prof.dept || "", bio: prof.bio || "", interests: (prof.interests || []).join(", ") });
  const [saved, setSaved] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function save() {
    if (previewOnly(demo)) return;
    const { error } = await sb.from("profiles").update({
      full_name: f.full_name.trim(), dept: f.dept.trim(), bio: f.bio.trim(),
      interests: f.interests.split(",").map((s) => s.trim()).filter(Boolean),
    }).eq("id", me.id);
    if (error) return fail(error);
    setSaved(true); onSaved();
  }
  return (
    <>
      <p className="kicker">you</p>
      <h1>This is you.</h1>
      <p className="lead">What people see next to your posts and in the people list.</p>
      <div className="card person">
        <Avatar name={f.full_name} size={64} />
        <div className="body">
          <p className="sm"><Tag>{roleLabel[prof.role] || prof.role}</Tag> <Tag gold={prof.verified} warn={!prof.verified}>{prof.verified ? "verified" : "waiting for verification"}</Tag></p>
          <label className="lbl" htmlFor="pf-name">Full name</label>
          <input id="pf-name" value={f.full_name} onChange={set("full_name")} />
          <label className="lbl" htmlFor="pf-dept">Department or class</label>
          <input id="pf-dept" value={f.dept} onChange={set("dept")} />
          <label className="lbl" htmlFor="pf-bio">About you</label>
          <textarea id="pf-bio" rows="3" value={f.bio} onChange={set("bio")} />
          <label className="lbl" htmlFor="pf-int">Interests, separated by commas</label>
          <input id="pf-int" value={f.interests} onChange={set("interests")} />
          <button className="btn" onClick={save}>Save changes</button>{" "}
          <button className="btn g" onClick={() => (demo ? onExitPreview?.() : sb.auth.signOut())}>{demo ? "Leave preview" : "Sign out"}</button>
          {saved && <span className="ok"> Saved.</span>}
        </div>
      </div>
      <YourWork me={me} demo={demo} />
    </>
  );
}

function YourWork({ me, demo }) {
  const [s] = useLoad(async () => {
    if (demo) {
      return {
        posts: demoData.allPosts().filter((p) => p.profiles?.full_name === "Alex Rivera"),
        guides: demoData.resources.filter((r) => r.author === me.id || r.profiles?.full_name === "Alex Rivera"),
      };
    }
    const [posts, guides] = await Promise.all([
      sb.from("posts").select("id,kind,title,status,created_at").eq("author", me.id).order("created_at", { ascending: false }),
      sb.from("resources").select("id,title,topic,created_at").eq("author", me.id).order("created_at", { ascending: false }),
    ]);
    return {
      posts: posts.error ? [] : must(posts),
      guides: guides.error ? [] : must(guides),
    };
  }, [demo, me.id]);
  return (
    <Wait s={s}>{({ posts, guides }) => (
      <>
        <div className="section-head"><h2>Your posts</h2></div>
        {posts.length ? posts.map((p) => (
          <div key={p.id} className="card sm">
            <Tag warn={p.status === "pending"} gold={p.status === "approved"}>{p.status || p.kind}</Tag>{" "}
            <a href={`#post-${p.id}`}><strong>{p.title}</strong></a>
          </div>
        )) : <p className="mut sm">Nothing published yet. Stories you write will stay on your profile.</p>}
        <div className="section-head"><h2>Your guidance books</h2></div>
        {guides.length ? guides.map((r) => (
          <div key={r.id} className="card sm"><Tag>{r.topic || "Guide"}</Tag> <strong>{r.title}</strong></div>
        )) : <p className="mut sm">Share a guide from Guides and it will live here too.</p>}
      </>
    )}</Wait>
  );
}
