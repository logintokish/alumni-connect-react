import { useState } from "react";
import { sb } from "./supabase";
import { Avatar, Empty, Wait, fail, must, roleLabel, useLoad, whenRel } from "./lib";
import * as demoData from "./demoData";

function previewOnly(demo) {
  if (!demo) return false;
  alert("Create an account to post, follow and comment for real.");
  return true;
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
        return fail(new Error("In Supabase SQL Editor run schema-additions.sql, then seed.sql."));
      }
      return fail(error);
    }
    onDone();
  }
  if (them === me.id) return null;
  return (
    <button className={`btn s${following ? " g" : ""}`} disabled={busy} onClick={toggle}>
      {following ? "Following" : "Follow"}
    </button>
  );
}

function demoPosts() {
  return demoData.allPosts().map((p) => ({
    ...p,
    replies: demoData.replies[p.id] || [],
    post_likes: [{ count: 4 }],
    liked: false,
  }));
}

export function CampusFeed({ me, prof, demo }) {
  const [s, reload] = useLoad(async () => {
    if (demo) {
      return { posts: demoPosts(), people: demoData.people.filter((p) => p.id !== me.id), following: new Set(demoData.follows) };
    }
    const [posts, people, fol, likes] = await Promise.all([
      sb.from("posts").select("id,author,kind,title,body,topic,created_at,profiles(full_name,role,dept),replies(id,body,created_at,author,profiles(full_name)),post_likes(user_id)").eq("status", "approved").order("created_at", { ascending: false }).limit(40),
      sb.from("profiles").select("id,full_name,role,dept,bio").neq("id", me.id).order("full_name").limit(12),
      sb.from("follows").select("following").eq("follower", me.id),
      sb.from("post_likes").select("post_id").eq("user_id", me.id),
    ]);
    if (posts.error && /post_likes|schema cache/i.test(posts.error.message || "")) {
      const fallback = await sb.from("posts").select("id,author,kind,title,body,topic,created_at,profiles(full_name,role,dept),replies(id,body,created_at,author,profiles(full_name))").eq("status", "approved").order("created_at", { ascending: false }).limit(40);
      return {
        posts: must(fallback),
        people: people.error ? [] : must(people),
        following: fol.error ? new Set() : new Set(must(fol).map((x) => x.following)),
      };
    }
    const following = fol.error ? new Set() : new Set(must(fol).map((x) => x.following));
    const liked = likes.error ? new Set() : new Set(must(likes).map((x) => x.post_id));
    const list = (posts.error ? [] : must(posts)).map((p) => ({ ...p, liked: liked.has(p.id) }));
    return { posts: list, people: people.error ? [] : must(people), following };
  }, [demo, me.id]);
  const [body, setBody] = useState("");
  async function publish() {
    const text = body.trim();
    if (!text) return;
    if (previewOnly(demo)) return;
    const title = text.split("\n")[0].slice(0, 80);
    const { error } = await sb.from("posts").insert({ kind: "blog", title, body: text, status: "approved" });
    if (error) return fail(error);
    setBody("");
    reload();
  }
  return (
    <div className="fb-grid">
      <aside className="fb-side">
        <a className="fb-me" href="#profile">
          <Avatar name={prof.full_name} size={40} />
          <span>{prof.full_name}</span>
        </a>
        <a href="#home">News Feed</a>
        <a href="#people">People</a>
        <a href="#profile">My profile</a>
      </aside>
      <div className="fb-main">
        <div className="card composer-open">
          <div className="person" style={{ alignItems: "flex-start" }}>
            <Avatar name={prof.full_name} size={40} />
            <textarea
              rows="3"
              placeholder={`What's on your mind, ${(prof.full_name || "").split(" ")[0]}?`}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </div>
          <div className="composer-actions">
            <button className="btn" disabled={!body.trim()} onClick={publish}>Post</button>
          </div>
        </div>
        <Wait s={s}>{({ posts, people, following }) => (
          <>
            {posts.length ? posts.map((p) => (
              <PostCard key={p.id} p={p} me={me} demo={demo} following={following} onDone={reload} />
            )) : (
              <Empty title="No posts yet" body="Be the first. Run seed.sql in Supabase to load a campus, or write something above." />
            )}
            <div className="fb-mobile-people">
              <PeopleRail me={me} people={people} following={following} demo={demo} onDone={reload} />
            </div>
          </>
        )}</Wait>
      </div>
      <Wait s={s}>{({ people, following }) => (
        <aside className="fb-rail">
          <PeopleRail me={me} people={people} following={following} demo={demo} onDone={reload} />
        </aside>
      )}</Wait>
    </div>
  );
}

function PeopleRail({ me, people, following, demo, onDone }) {
  return (
    <div className="card">
      <h3>People you may know</h3>
      {people.length ? people.slice(0, 6).map((u) => (
        <div key={u.id} className="person suggest">
          <Avatar name={u.full_name} size={36} />
          <div className="body">
            <a href={`#person-${u.id}`}><strong>{u.full_name}</strong></a>
            <div className="sm mut">{u.dept || roleLabel[u.role]}</div>
            <FollowButton me={me} them={u.id} following={following.has(u.id)} demo={demo} onDone={onDone} />
          </div>
        </div>
      )) : <p className="sm mut">Run seed.sql so classmates show up here.</p>}
      <a className="sm" href="#people">See all</a>
    </div>
  );
}

function PostCard({ p, me, demo, following, onDone }) {
  const [comment, setComment] = useState("");
  const replies = p.replies || [];
  const likeCount = Array.isArray(p.post_likes) ? p.post_likes.length : (p.post_likes?.[0]?.count || 0);
  async function like() {
    if (previewOnly(demo)) return;
    const { error } = p.liked
      ? await sb.from("post_likes").delete().eq("post_id", p.id).eq("user_id", me.id)
      : await sb.from("post_likes").insert({ post_id: p.id, user_id: me.id });
    if (error) return fail(error);
    onDone();
  }
  async function send() {
    if (!comment.trim()) return;
    if (previewOnly(demo)) return;
    const { error } = await sb.from("replies").insert({ post_id: p.id, body: comment.trim() });
    if (error) return fail(error);
    setComment("");
    onDone();
  }
  return (
    <article className="card post">
      <div className="person">
        <Avatar name={p.profiles?.full_name} size={40} />
        <div className="body">
          <a href={p.author ? `#person-${p.author}` : "#people"}><strong>{p.profiles?.full_name}</strong></a>
          {p.author && following?.has(p.author) && <span className="sm mut"> · following</span>}
          <div className="sm mut">{whenRel(p.created_at)}{p.topic ? ` · ${p.topic}` : ""}</div>
        </div>
      </div>
      {p.title && p.title !== p.body.slice(0, 80) && <h3 className="post-title">{p.title}</h3>}
      <p className="post-body">{p.body}</p>
      <div className="post-counts sm mut">
        {likeCount > 0 && <span>{likeCount} like{likeCount === 1 ? "" : "s"}</span>}
        {replies.length > 0 && <span>{replies.length} comment{replies.length === 1 ? "" : "s"}</span>}
      </div>
      <div className="post-actions">
        <button type="button" className={p.liked ? "on" : ""} onClick={like}>Like</button>
        <button type="button" onClick={() => document.getElementById(`c-${p.id}`)?.focus()}>Comment</button>
        {p.author && <a href={`#person-${p.author}`}>Profile</a>}
      </div>
      <div className="comments">
        {replies.map((r) => (
          <div key={r.id} className="person comment">
            <Avatar name={r.profiles?.full_name} size={28} />
            <div className="bubble">
              <a href={r.author ? `#person-${r.author}` : "#people"}><strong>{r.profiles?.full_name}</strong></a>
              <span> {r.body}</span>
              <div className="sm mut">{whenRel(r.created_at)}</div>
            </div>
          </div>
        ))}
        <div className="person comment">
          <Avatar name={me.full_name || ""} size={28} />
          <input
            id={`c-${p.id}`}
            placeholder="Write a comment…"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
          />
        </div>
      </div>
    </article>
  );
}

export function People({ me, demo }) {
  const [s, reload] = useLoad(async () => {
    if (demo) return { people: demoData.people.filter((p) => p.id !== me.id), following: new Set(demoData.follows) };
    const [people, fol] = await Promise.all([
      sb.from("profiles").select("id,full_name,role,dept,bio,interests").neq("id", me.id).order("full_name"),
      sb.from("follows").select("following").eq("follower", me.id),
    ]);
    return {
      people: must(people),
      following: fol.error ? new Set() : new Set(must(fol).map((x) => x.following)),
    };
  }, [demo, me.id]);
  const [q, setQ] = useState("");
  return (
    <>
      <h1>People</h1>
      <p className="lead">Find classmates, follow them, read what they posted.</p>
      <input placeholder="Search people" aria-label="Search people" value={q} onChange={(e) => setQ(e.target.value)} />
      <Wait s={s}>{({ people, following }) => {
        const needle = q.trim().toLowerCase();
        const list = people.filter((u) => {
          if (!needle) return true;
          return [u.full_name, u.dept, u.bio, ...(u.interests || [])].join(" ").toLowerCase().includes(needle);
        });
        return list.length ? (
          <div className="people-grid">
            {list.map((u) => (
              <div key={u.id} className="card person">
                <Avatar name={u.full_name} size={56} />
                <div className="body">
                  <a href={`#person-${u.id}`}><strong>{u.full_name}</strong></a>
                  <div className="sm mut">{u.dept || roleLabel[u.role]}</div>
                  <p className="sm" style={{ margin: "6px 0 10px" }}>{u.bio}</p>
                  <FollowButton me={me} them={u.id} following={following.has(u.id)} demo={demo} onDone={reload} />
                </div>
              </div>
            ))}
          </div>
        ) : <Empty title="No people in the database yet" body="In Supabase → SQL Editor, run seed.sql. Then refresh." />;
      }}</Wait>
    </>
  );
}

export function Person({ id, me, demo }) {
  const [s, reload] = useLoad(async () => {
    if (demo) {
      const person = demoData.people.find((p) => String(p.id) === String(id));
      if (!person) throw new Error("Person not found.");
      return {
        person,
        posts: demoPosts().filter((p) => p.author === id || p.profiles?.full_name === person.full_name),
        following: demoData.follows.includes(id),
      };
    }
    const [person, posts, fol] = await Promise.all([
      sb.from("profiles").select("*").eq("id", id).maybeSingle(),
      sb.from("posts").select("id,author,kind,title,body,topic,created_at,profiles(full_name,role),replies(id,body,created_at,author,profiles(full_name)),post_likes(user_id)").eq("author", id).eq("status", "approved").order("created_at", { ascending: false }),
      sb.from("follows").select("following").eq("follower", me.id).eq("following", id),
    ]);
    if (person.error) throw person.error;
    if (!person.data) throw new Error("Person not found.");
    let list = posts.error ? [] : must(posts);
    const liked = new Set((list.flatMap((p) => (p.post_likes || []).map((l) => (l.user_id === me.id ? p.id : null))).filter(Boolean)));
    list = list.map((p) => ({ ...p, liked: liked.has(p.id) }));
    return { person: person.data, posts: list, following: fol.error ? false : must(fol).length > 0 };
  }, [id, demo, me.id]);
  return (
    <Wait s={s}>{({ person, posts, following }) => (
      <>
        <div className="cover">
          <Avatar name={person.full_name} size={88} />
          <div>
            <h1>{person.full_name}</h1>
            <p className="mut">{person.dept || roleLabel[person.role]}</p>
            {person.id !== me.id && <FollowButton me={me} them={person.id} following={following} demo={demo} onDone={reload} />}
          </div>
        </div>
        {person.bio && <div className="card"><h3>About</h3><p style={{ margin: 0 }}>{person.bio}</p></div>}
        <h2>Wall</h2>
        {posts.length ? posts.map((p) => (
          <PostCard key={p.id} p={p} me={me} demo={demo} onDone={reload} />
        )) : <Empty title="No posts yet" body="When they write something, it shows on this wall." />}
      </>
    )}</Wait>
  );
}

export function Profile({ me, prof, onSaved, demo, onExitPreview }) {
  const [f, setF] = useState({ full_name: prof.full_name || "", dept: prof.dept || "", bio: prof.bio || "", interests: (prof.interests || []).join(", ") });
  const [saved, setSaved] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const [s, reload] = useLoad(async () => {
    if (demo) return demoPosts().filter((p) => p.profiles?.full_name === prof.full_name);
    const posts = await sb.from("posts").select("id,author,kind,title,body,topic,created_at,profiles(full_name,role),replies(id,body,created_at,author,profiles(full_name)),post_likes(user_id)").eq("author", me.id).order("created_at", { ascending: false });
    return posts.error ? [] : must(posts).map((p) => ({ ...p, liked: (p.post_likes || []).some((l) => l.user_id === me.id) }));
  }, [demo, me.id]);
  async function save() {
    if (previewOnly(demo)) return;
    const { error } = await sb.from("profiles").update({
      full_name: f.full_name.trim(), dept: f.dept.trim(), bio: f.bio.trim(),
      interests: f.interests.split(",").map((x) => x.trim()).filter(Boolean),
    }).eq("id", me.id);
    if (error) return fail(error);
    setSaved(true); onSaved();
  }
  return (
    <>
      <div className="cover">
        <Avatar name={f.full_name} size={88} />
        <div>
          <h1>{f.full_name || "You"}</h1>
          <p className="mut">{f.dept || roleLabel[prof.role]}</p>
        </div>
      </div>
      <div className="card">
        <h3>Edit profile</h3>
        <label className="lbl" htmlFor="pf-name">Name</label>
        <input id="pf-name" value={f.full_name} onChange={set("full_name")} />
        <label className="lbl" htmlFor="pf-dept">Class / department</label>
        <input id="pf-dept" value={f.dept} onChange={set("dept")} />
        <label className="lbl" htmlFor="pf-bio">About</label>
        <textarea id="pf-bio" rows="3" value={f.bio} onChange={set("bio")} />
        <button className="btn" onClick={save}>Save</button>{" "}
        <button className="btn g" onClick={() => (demo ? onExitPreview?.() : sb.auth.signOut())}>{demo ? "Leave preview" : "Log out"}</button>
        {saved && <span className="ok"> Saved.</span>}
      </div>
      <h2>Your wall</h2>
      <Wait s={s}>{(posts) => posts.length ? posts.map((p) => (
        <PostCard key={p.id} p={p} me={me} demo={demo} onDone={reload} />
      )) : <Empty title="Nothing on your wall yet" body="Post from Home and it will land here." />}</Wait>
    </>
  );
}
