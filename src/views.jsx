import { useState } from "react";
import { sb } from "./supabase";
import { Avatar, Empty, Wait, fail, must, roleLabel, useLoad, whenRel } from "./lib";
import * as demoData from "./demoData";

function previewOnly(demo) {
  if (!demo) return false;
  alert("Create an account to post, follow and comment for real.");
  return true;
}

// Relationship to another person: "friends", "sent" (I asked them), "received" (they asked me), or undefined.
async function loadRels(meId, demo) {
  if (demo) return Object.fromEntries(demoData.follows.map((id) => [String(id), "friends"]));
  const mine = `follower.eq.${meId},following.eq.${meId}`;
  let r = await sb.from("follows").select("follower,following,status").or(mine);
  if (r.error && /status/i.test(r.error.message || "")) r = await sb.from("follows").select("follower,following").or(mine);
  const rels = {};
  for (const f of r.error ? [] : r.data) {
    const sentByMe = String(f.follower) === String(meId);
    const other = String(sentByMe ? f.following : f.follower);
    if ((f.status ?? "accepted") === "accepted") rels[other] = "friends";
    else if (rels[other] !== "friends") rels[other] = sentByMe ? "sent" : "received";
  }
  return rels;
}

function FriendButton({ me, them, rel, demo, onDone, big }) {
  const [busy, setBusy] = useState(false);
  const mine = String(me?.id || "");
  const theirs = String(them || "");
  if (!theirs || theirs === mine) return null;
  async function run(e, action) {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    if (previewOnly(demo)) return;
    if (action === "unfriend" && !window.confirm("Remove this friend?")) return;
    setBusy(true);
    const pair = `and(follower.eq.${mine},following.eq.${theirs}),and(follower.eq.${theirs},following.eq.${mine})`;
    const { error } =
      action === "add" ? await sb.from("follows").insert({ follower: mine, following: theirs })
      : action === "accept" ? await sb.from("follows").update({ status: "accepted" }).eq("follower", theirs).eq("following", mine)
      : await sb.from("follows").delete().or(pair);
    setBusy(false);
    if (error) {
      if (/status|does not exist|schema cache/i.test(error.message || "")) {
        return fail(new Error("Friend requests need one database update: in Supabase SQL Editor run friends.sql."));
      }
      return fail(error);
    }
    window.dispatchEvent(new Event("friends-changed"));
    onDone();
  }
  const cls = `btn add${big ? "" : " s"}`;
  if (rel === "received") {
    return (
      <span className="btn-pair">
        <button type="button" className={cls} disabled={busy} onClick={(e) => run(e, "accept")}>Confirm</button>
        <button type="button" className={`${cls} g`} disabled={busy} onClick={(e) => run(e, "decline")}>Delete</button>
      </span>
    );
  }
  if (rel === "sent") return <button type="button" className={`${cls} g`} disabled={busy} onClick={(e) => run(e, "cancel")}>Cancel request</button>;
  if (rel === "friends") return <button type="button" className={`${cls} g`} disabled={busy} onClick={(e) => run(e, "unfriend")}>✓ Friends</button>;
  return <button type="button" className={cls} disabled={busy} onClick={(e) => run(e, "add")}>Add friend</button>;
}

// post_likes also links posts to profiles, so the author embed must name its foreign key.
const POST_FIELDS = "id,author,kind,title,body,topic,created_at,profiles!posts_author_fkey(full_name,role,dept),replies(id,body,created_at,author,profiles(full_name)),post_likes(user_id)";

function postQuery() {
  return sb.from("posts").select(POST_FIELDS).order("created_at", { referencedTable: "replies", ascending: true });
}

function withLiked(list, meId) {
  return list.map((p) => ({ ...p, liked: (p.post_likes || []).some((l) => String(l.user_id) === String(meId)) }));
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
      return { posts: demoPosts(), people: demoData.people.filter((p) => p.id !== me.id), rels: await loadRels(me.id, demo) };
    }
    const [posts, people, rels] = await Promise.all([
      postQuery().eq("status", "approved").order("created_at", { ascending: false }).limit(50),
      sb.from("profiles").select("id,full_name,role,dept,bio").neq("id", me.id).order("full_name").limit(200),
      loadRels(me.id),
    ]);
    return { posts: withLiked(must(posts), me.id), people: people.error ? [] : must(people), rels };
  }, [demo, me.id]);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  async function publish() {
    const text = body.trim();
    if (!text || busy) return;
    if (previewOnly(demo)) return;
    setBusy(true);
    const title = text.split("\n")[0].slice(0, 80);
    const { error } = await sb.from("posts").insert({ kind: "blog", title, body: text, status: "approved" });
    setBusy(false);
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
        <a href="#people">Friends</a>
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
            <button className="btn" disabled={!body.trim() || busy} onClick={publish}>{busy ? "Posting…" : "Post"}</button>
          </div>
        </div>
        <Wait s={s}>{({ posts, people, rels }) => (
          <>
            <RequestsCard me={me} people={people} rels={rels} demo={demo} onDone={reload} />
            <FriendStrip me={me} people={people.filter((u) => !rels[String(u.id)])} rels={rels} demo={demo} onDone={reload} />
            {posts.length ? posts.map((p) => (
              <PostCard key={p.id} p={p} me={me} demo={demo} rels={rels} onDone={reload} />
            )) : (
              <Empty title="No posts yet" body="Be the first. Run seed.sql in Supabase to load a campus, or write something above." />
            )}
          </>
        )}</Wait>
      </div>
      <Wait s={s}>{({ people, rels }) => (
        <aside className="fb-rail">
          <PeopleRail me={me} people={people} rels={rels} demo={demo} onDone={reload} />
        </aside>
      )}</Wait>
    </div>
  );
}

function RequestsCard({ me, people, rels, demo, onDone }) {
  const list = people.filter((u) => rels[String(u.id)] === "received");
  if (!list.length) return null;
  return (
    <section className="card requests">
      <div className="row sp">
        <h3 style={{ margin: 0 }}>Friend requests <span className="count">{list.length}</span></h3>
        <a className="sm" href="#people">See all</a>
      </div>
      {list.slice(0, 3).map((u) => (
        <div key={u.id} className="person suggest">
          <Avatar name={u.full_name} size={44} />
          <div className="body">
            <a href={`#person-${u.id}`}><strong>{u.full_name}</strong></a>
            <div className="sm mut">{u.dept || roleLabel[u.role]} · wants to be friends</div>
          </div>
          <FriendButton me={me} them={u.id} rel="received" demo={demo} onDone={onDone} />
        </div>
      ))}
    </section>
  );
}

function FriendStrip({ me, people, rels, demo, onDone }) {
  const list = (people || []).filter((u) => String(u.id) !== String(me.id));
  if (!list.length) return null;
  return (
    <section className="card friend-strip">
      <div className="row sp">
        <h3 style={{ margin: 0 }}>People you may know</h3>
        <a className="sm" href="#people">See all</a>
      </div>
      <div className="friend-row">
        {list.slice(0, 8).map((u) => (
          <div key={u.id} className="friend-card">
            <a href={`#person-${u.id}`} className="friend-photo">
              <Avatar name={u.full_name} size={72} />
            </a>
            <a href={`#person-${u.id}`}><strong>{u.full_name}</strong></a>
            <span className="sm mut">{u.dept || roleLabel[u.role]}</span>
            <FriendButton me={me} them={u.id} rel={rels[String(u.id)]} demo={demo} onDone={onDone} />
          </div>
        ))}
      </div>
    </section>
  );
}

function PeopleRail({ me, people, rels, demo, onDone }) {
  const friends = people.filter((u) => rels[String(u.id)] === "friends");
  return (
    <div className="card">
      <h3>Friends <span className="count">{friends.length}</span></h3>
      {friends.length ? friends.slice(0, 8).map((u) => (
        <a key={u.id} className="person suggest" href={`#person-${u.id}`}>
          <Avatar name={u.full_name} size={36} />
          <div className="body">
            <strong>{u.full_name}</strong>
            <div className="sm mut">{u.dept || roleLabel[u.role]}</div>
          </div>
        </a>
      )) : <p className="sm mut">No friends yet. Send a request to someone below or in Friends.</p>}
      <a className="sm" href="#people">See all</a>
    </div>
  );
}

function PostCard({ p, me, demo, rels, onDone }) {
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
  async function remove(table, id, what) {
    if (previewOnly(demo) || !window.confirm(`Delete this ${what}?`)) return;
    const { error } = await sb.from(table).delete().eq("id", id);
    if (error) return fail(error);
    onDone();
  }
  const isMine = (author) => String(author) === String(me.id);
  return (
    <article className="card post">
      <div className="person">
        <Avatar name={p.profiles?.full_name} size={40} />
        <div className="body">
          <div className="row sp">
            <div>
              <a href={p.author ? `#person-${p.author}` : "#people"}><strong>{p.profiles?.full_name}</strong></a>
              <div className="sm mut">{whenRel(p.created_at)}{p.topic ? ` · ${p.topic}` : ""}</div>
            </div>
            {p.author && isMine(p.author) ? (
              <button type="button" className="link-btn sm" onClick={() => remove("posts", p.id, "post")}>Delete</button>
            ) : p.author && rels && (
              <FriendButton me={me} them={p.author} rel={rels[String(p.author)]} demo={demo} onDone={onDone} />
            )}
          </div>
        </div>
      </div>
      {p.title && !(p.body || "").startsWith(p.title) && <h3 className="post-title">{p.title}</h3>}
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
              <div className="sm mut">
                {whenRel(r.created_at)}
                {isMine(r.author) && <> · <button type="button" className="link-btn" onClick={() => remove("replies", r.id, "comment")}>Delete</button></>}
              </div>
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
          {comment.trim() && <button type="button" className="btn sm" onClick={send}>Send</button>}
        </div>
      </div>
    </article>
  );
}

export function People({ me, demo, query, setQuery }) {
  const [s, reload] = useLoad(async () => {
    if (demo) return { people: demoData.people.filter((p) => p.id !== me.id), rels: await loadRels(me.id, demo) };
    const [people, rels] = await Promise.all([
      sb.from("profiles").select("id,full_name,role,dept,bio,interests").neq("id", me.id).order("full_name"),
      loadRels(me.id),
    ]);
    return { people: must(people), rels };
  }, [demo, me.id]);
  const [localQ, setLocalQ] = useState("");
  const q = setQuery ? query : localQ;
  const setQ = setQuery || setLocalQ;
  const sections = [
    ["received", "Friend requests", "People who want to be your friend. Confirm to connect."],
    ["sent", "Requests you sent", "Waiting for them to accept."],
    ["friends", "Your friends", null],
    [undefined, "People you may know", "Send a request. They'll see it in their Friends tab."],
  ];
  return (
    <>
      <h1>Friends</h1>
      <input placeholder="Search people" aria-label="Search people" value={q} onChange={(e) => setQ(e.target.value)} />
      <Wait s={s}>{({ people, rels }) => {
        const needle = q.trim().toLowerCase();
        const list = people.filter((u) => {
          if (!needle) return true;
          return [u.full_name, u.dept, u.bio, ...(u.interests || [])].join(" ").toLowerCase().includes(needle);
        });
        if (!list.length) return <Empty title={needle ? "Nobody matches that search" : "No people yet"} body={needle ? "Try a name, course or interest." : "Invite classmates to join."} />;
        return sections.map(([rel, title, hint]) => {
          const group = list.filter((u) => rels[String(u.id)] === rel);
          if (!group.length && rel !== "friends") return null;
          return (
            <section key={title} className="friend-section">
              <h2>{title} <span className="count">{group.length}</span></h2>
              {hint && <p className="sm mut">{hint}</p>}
              {group.length ? (
                <div className="people-grid">
                  {group.map((u) => (
                    <div key={u.id} className="card person">
                      <Avatar name={u.full_name} size={56} />
                      <div className="body">
                        <a href={`#person-${u.id}`}><strong>{u.full_name}</strong></a>
                        <div className="sm mut">{u.dept || roleLabel[u.role]}</div>
                        {u.bio && <p className="sm" style={{ margin: "6px 0 10px" }}>{u.bio}</p>}
                        <FriendButton me={me} them={u.id} rel={rel} demo={demo} onDone={reload} big />
                      </div>
                    </div>
                  ))}
                </div>
              ) : <p className="sm mut">No friends yet. When someone accepts your request, they show up here.</p>}
            </section>
          );
        });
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
        rels: await loadRels(me.id, demo),
      };
    }
    const [person, posts, rels] = await Promise.all([
      sb.from("profiles").select("*").eq("id", id).maybeSingle(),
      postQuery().eq("author", id).eq("status", "approved").order("created_at", { ascending: false }),
      loadRels(me.id),
    ]);
    if (person.error) throw person.error;
    if (!person.data) throw new Error("Person not found.");
    return { person: person.data, posts: withLiked(must(posts), me.id), rels };
  }, [id, demo, me.id]);
  return (
    <Wait s={s}>{({ person, posts, rels }) => (
      <>
        <div className="cover">
          <Avatar name={person.full_name} size={88} />
          <div>
            <h1>{person.full_name}</h1>
            <p className="mut">{person.dept || roleLabel[person.role]}</p>
            {rels[String(person.id)] === "received" && <p className="sm">{person.full_name.split(" ")[0]} sent you a friend request.</p>}
            {String(person.id) !== String(me.id) && <FriendButton me={me} them={person.id} rel={rels[String(person.id)]} demo={demo} onDone={reload} big />}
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
    const posts = await postQuery().eq("author", me.id).order("created_at", { ascending: false });
    return withLiked(must(posts), me.id);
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
