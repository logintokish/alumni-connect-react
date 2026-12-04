import { useEffect, useRef, useState } from "react";
import { sb } from "./supabase";
import { Avatar, Empty, Wait, fail, must, roleLabel, uploadImage, useLoad, whenRel } from "./lib";
import * as demoData from "./demoData";

function previewOnly(demo) {
  if (!demo) return false;
  alert("Create an account to post, add friends and comment for real.");
  return true;
}

const PROFILE_FIELDS = "id,full_name,role,dept,bio,interests,avatar_url";

// Relationship to another person: "friends", "sent" (I asked them), "received" (they asked me), or undefined.
// relSince holds when each relationship started, keyed by the rels object it belongs to.
const relSince = new WeakMap();
async function loadRels(meId, demo) {
  if (demo) return Object.fromEntries(demoData.follows.map((id) => [String(id), "friends"]));
  const mine = `follower.eq.${meId},following.eq.${meId}`;
  let r = await sb.from("follows").select("follower,following,status,created_at").or(mine);
  if (r.error && /status/i.test(r.error.message || "")) r = await sb.from("follows").select("follower,following,created_at").or(mine);
  const rels = {};
  const since = {};
  for (const f of r.error ? [] : r.data) {
    const sentByMe = String(f.follower) === String(meId);
    const other = String(sentByMe ? f.following : f.follower);
    if ((f.status ?? "accepted") === "accepted") rels[other] = "friends";
    else if (rels[other] !== "friends") rels[other] = sentByMe ? "sent" : "received";
    since[other] = f.created_at;
  }
  relSince.set(rels, since);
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
      if (/row-level security/i.test(error.message || "")) return fail(new Error("They already sent you a request. Refresh the page and press Confirm."));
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
  return <button type="button" className={cls} disabled={busy} onClick={(e) => run(e, "add")}>{busy ? "Sending…" : "+ Add friend"}</button>;
}

// post_likes also links posts to profiles, so the author embed must name its foreign key.
const POST_FIELDS = "id,author,kind,title,body,topic,image_url,created_at,profiles!posts_author_fkey(full_name,role,dept,avatar_url),replies(id,body,created_at,author,profiles(full_name,avatar_url)),post_likes(user_id)";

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

function Composer({ me, prof, demo, onPosted }) {
  const [body, setBody] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const pick = useRef(null);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);
  function choose(e) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/")) return fail(new Error("Please choose an image (JPG, PNG, WebP or GIF)."));
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }
  function clearImage() {
    setFile(null);
    setPreview("");
  }
  async function publish() {
    const text = body.trim();
    if ((!text && !file) || busy) return;
    if (previewOnly(demo)) return;
    setBusy(true);
    try {
      const image_url = file ? await uploadImage("post-images", me.id, file) : null;
      const title = text ? text.split("\n")[0].slice(0, 80) : "Shared a photo";
      const { error } = await sb.from("posts").insert({ kind: "blog", title, body: text, image_url, status: "approved" });
      if (error) throw error;
      setBody("");
      clearImage();
      onPosted();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="card composer-open">
      <div className="person" style={{ alignItems: "flex-start" }}>
        <Avatar name={prof.full_name} url={prof.avatar_url} size={40} />
        <textarea
          rows="3"
          placeholder={`What's on your mind, ${(prof.full_name || "").split(" ")[0]}?`}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </div>
      {preview && (
        <div className="composer-preview">
          <img src={preview} alt="Selected" />
          <button type="button" className="remove" aria-label="Remove photo" onClick={clearImage}>×</button>
        </div>
      )}
      <div className="composer-actions">
        <input ref={pick} type="file" accept="image/*" hidden onChange={choose} />
        <button type="button" className="btn g photo-btn" onClick={() => pick.current?.click()} disabled={busy}>
          <span aria-hidden="true">🖼️</span> Photo
        </button>
        <button className="btn" disabled={(!body.trim() && !file) || busy} onClick={publish}>{busy ? "Posting…" : "Post"}</button>
      </div>
    </div>
  );
}

export function CampusFeed({ me, prof, demo }) {
  const [s, reload] = useLoad(async () => {
    if (demo) {
      return { posts: demoPosts(), people: demoData.people.filter((p) => p.id !== me.id), rels: await loadRels(me.id, demo) };
    }
    const [posts, people, rels] = await Promise.all([
      postQuery().eq("status", "approved").order("created_at", { ascending: false }).limit(50),
      sb.from("profiles").select(PROFILE_FIELDS).neq("id", me.id).order("full_name").limit(200),
      loadRels(me.id),
    ]);
    return { posts: withLiked(must(posts), me.id), people: people.error ? [] : must(people), rels };
  }, [demo, me.id]);
  return (
    <div className="fb-grid">
      <aside className="fb-side">
        <a className="fb-me" href="#profile">
          <Avatar name={prof.full_name} url={prof.avatar_url} size={40} />
          <span>{prof.full_name}</span>
        </a>
        <a href="#home">News Feed</a>
        <a href="#people">Friends</a>
        <a href="#profile">My profile</a>
      </aside>
      <div className="fb-main">
        <Composer me={me} prof={prof} demo={demo} onPosted={reload} />
        <Wait s={s}>{({ posts, people, rels }) => (
          <>
            <RequestsCard me={me} people={people} rels={rels} demo={demo} onDone={reload} />
            <FriendStrip me={me} people={people.filter((u) => !rels[String(u.id)])} rels={rels} demo={demo} onDone={reload} />
            {posts.length ? posts.map((p) => (
              <PostCard key={p.id} p={p} me={me} demo={demo} rels={rels} onDone={reload} />
            )) : (
              <Empty title="No posts yet" body="Be the first. Write something above." />
            )}
          </>
        )}</Wait>
      </div>
      <Wait s={s}>{({ people, rels }) => (
        <aside className="fb-rail">
          <PeopleRail people={people} rels={rels} />
        </aside>
      )}</Wait>
    </div>
  );
}

function RequestsCard({ me, people, rels, demo, onDone }) {
  const list = people.filter((u) => rels[String(u.id)] === "received");
  if (!list.length) return null;
  const since = relSince.get(rels) || {};
  return (
    <section className="card requests">
      <div className="row sp">
        <h3 style={{ margin: 0 }}>Friend requests <span className="badge">{list.length}</span></h3>
        <a className="sm" href="#people">See all</a>
      </div>
      {list.slice(0, 3).map((u) => (
        <div key={u.id} className="request-row">
          <a href={`#person-${u.id}`}><Avatar name={u.full_name} url={u.avatar_url} size={52} /></a>
          <div className="body">
            <a href={`#person-${u.id}`}><strong>{u.full_name}</strong></a>
            <div className="sm mut">{u.dept || roleLabel[u.role]}{since[String(u.id)] ? ` · ${whenRel(since[String(u.id)])}` : ""}</div>
            <FriendButton me={me} them={u.id} rel="received" demo={demo} onDone={onDone} />
          </div>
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
              <Avatar name={u.full_name} url={u.avatar_url} size={72} />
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

function PeopleRail({ people, rels }) {
  const friends = people.filter((u) => rels[String(u.id)] === "friends");
  return (
    <div className="card">
      <h3>Friends <span className="count">{friends.length}</span></h3>
      {friends.length ? friends.slice(0, 8).map((u) => (
        <a key={u.id} className="person suggest" href={`#person-${u.id}`}>
          <Avatar name={u.full_name} url={u.avatar_url} size={36} />
          <div className="body">
            <strong>{u.full_name}</strong>
            <div className="sm mut">{u.dept || roleLabel[u.role]}</div>
          </div>
        </a>
      )) : <p className="sm mut">No friends yet. Send a request from People you may know.</p>}
      <a className="sm" href="#people">See all</a>
    </div>
  );
}

const SHOWN_COMMENTS = 3;

function PostCard({ p, me, demo, rels, onDone }) {
  const [liked, setLiked] = useState(p.liked);
  const [likeCount, setLikeCount] = useState(Array.isArray(p.post_likes) ? p.post_likes.length : (p.post_likes?.[0]?.count || 0));
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const input = useRef(null);
  useEffect(() => {
    setLiked(p.liked);
    setLikeCount(Array.isArray(p.post_likes) ? p.post_likes.length : (p.post_likes?.[0]?.count || 0));
  }, [p]);
  const replies = p.replies || [];
  const visible = showAll ? replies : replies.slice(-SHOWN_COMMENTS);
  async function like() {
    if (previewOnly(demo)) return;
    const next = !liked;
    setLiked(next);
    setLikeCount((n) => n + (next ? 1 : -1));
    const { error } = next
      ? await sb.from("post_likes").insert({ post_id: p.id, user_id: me.id })
      : await sb.from("post_likes").delete().eq("post_id", p.id).eq("user_id", me.id);
    if (error && !/duplicate/i.test(error.message)) {
      setLiked(!next);
      setLikeCount((n) => n + (next ? -1 : 1));
      fail(error);
    }
  }
  async function send(e) {
    e?.preventDefault();
    const text = comment.trim();
    if (!text || sending) return;
    if (previewOnly(demo)) return;
    setSending(true);
    const { error } = await sb.from("replies").insert({ post_id: p.id, body: text });
    setSending(false);
    if (error) return fail(error);
    setComment("");
    setShowAll(true);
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
        <a href={p.author ? `#person-${p.author}` : "#people"}>
          <Avatar name={p.profiles?.full_name} url={p.profiles?.avatar_url} size={40} />
        </a>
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
      {p.title && p.title !== "Shared a photo" && !(p.body || "").startsWith(p.title) && <h3 className="post-title">{p.title}</h3>}
      {p.body && <p className="post-body">{p.body}</p>}
      {p.image_url && (
        <a href={p.image_url} target="_blank" rel="noreferrer" className="post-img">
          <img src={p.image_url} alt="" loading="lazy" />
        </a>
      )}
      <div className="post-counts sm mut">
        <span>{likeCount > 0 ? `👍 ${likeCount} like${likeCount === 1 ? "" : "s"}` : ""}</span>
        {replies.length > 0 && (
          <button type="button" className="link-btn" onClick={() => setShowAll(true)}>
            {replies.length} comment{replies.length === 1 ? "" : "s"}
          </button>
        )}
      </div>
      <div className="post-actions">
        <button type="button" className={liked ? "on" : ""} aria-pressed={liked} onClick={like}>
          {liked ? "👎 Unlike" : "👍 Like"}
        </button>
        <button type="button" onClick={() => input.current?.focus()}>💬 Comment</button>
        {p.author && <a href={`#person-${p.author}`}>👤 Profile</a>}
      </div>
      <div className="comments">
        {!showAll && replies.length > SHOWN_COMMENTS && (
          <button type="button" className="link-btn sm more" onClick={() => setShowAll(true)}>
            View all {replies.length} comments
          </button>
        )}
        {visible.map((r) => (
          <div key={r.id} className="person comment">
            <a href={r.author ? `#person-${r.author}` : "#people"}>
              <Avatar name={r.profiles?.full_name} url={r.profiles?.avatar_url} size={28} />
            </a>
            <div>
              <div className="bubble">
                <a href={r.author ? `#person-${r.author}` : "#people"}><strong>{r.profiles?.full_name}</strong></a>
                <div>{r.body}</div>
              </div>
              <div className="sm mut comment-meta">
                {whenRel(r.created_at)}
                {isMine(r.author) && <> · <button type="button" className="link-btn" onClick={() => remove("replies", r.id, "comment")}>Delete</button></>}
              </div>
            </div>
          </div>
        ))}
        <form className="person comment comment-form" onSubmit={send}>
          <Avatar name={me.full_name || ""} url={me.avatar_url} size={28} />
          <input
            ref={input}
            placeholder="Write a comment…"
            aria-label="Write a comment"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
          <button type="submit" className="btn s" disabled={!comment.trim() || sending}>{sending ? "Posting…" : "Post"}</button>
        </form>
      </div>
    </article>
  );
}

export function People({ me, demo, query, setQuery }) {
  const [s, reload] = useLoad(async () => {
    if (demo) return { people: demoData.people.filter((p) => p.id !== me.id), rels: await loadRels(me.id, demo) };
    const [people, rels] = await Promise.all([
      sb.from("profiles").select(PROFILE_FIELDS).neq("id", me.id).order("full_name"),
      loadRels(me.id),
    ]);
    return { people: must(people), rels };
  }, [demo, me.id]);
  const [localQ, setLocalQ] = useState("");
  const q = setQuery ? query : localQ;
  const setQ = setQuery || setLocalQ;
  const [tab, setTab] = useState("all");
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
        const since = relSince.get(rels) || {};
        const needle = q.trim().toLowerCase();
        const list = people.filter((u) => {
          if (!needle) return true;
          return [u.full_name, u.dept, u.bio, ...(u.interests || [])].join(" ").toLowerCase().includes(needle);
        });
        const count = (rel) => list.filter((u) => rels[String(u.id)] === rel).length;
        const tabs = [["all", "All"], ["received", "Requests"], ["sent", "Sent"], ["friends", "Your friends"], ["suggest", "Suggestions"]];
        const shown = sections.filter(([rel]) => tab === "all" || (tab === "suggest" ? rel === undefined : rel === tab));
        return (
          <>
            <div className="tabs" role="tablist">
              {tabs.map(([id, label]) => {
                const n = id === "all" ? 0 : count(id === "suggest" ? undefined : id);
                return (
                  <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>
                    {label}{id !== "all" && <span className={id === "received" && n ? "badge" : "count"}>{n}</span>}
                  </button>
                );
              })}
            </div>
            {!list.length && <Empty title={needle ? "Nobody matches that search" : "No people yet"} body={needle ? "Try a name, course or interest." : "Invite classmates to join."} />}
            {list.length > 0 && shown.map(([rel, title, hint]) => {
              const group = list.filter((u) => rels[String(u.id)] === rel);
              if (!group.length && tab === "all" && rel !== "friends") return null;
              return (
                <section key={title} className="friend-section">
                  <h2>{title} <span className="count">{group.length}</span></h2>
                  {hint && <p className="sm mut">{hint}</p>}
                  {group.length ? (
                    <div className="people-grid">
                      {group.map((u) => (
                        <div key={u.id} className="card person">
                          <a href={`#person-${u.id}`}><Avatar name={u.full_name} url={u.avatar_url} size={64} /></a>
                          <div className="body">
                            <a href={`#person-${u.id}`}><strong>{u.full_name}</strong></a>
                            <div className="sm mut">
                              {u.dept || roleLabel[u.role]}
                              {rel === "received" && since[String(u.id)] && ` · requested ${whenRel(since[String(u.id)])}`}
                              {rel === "sent" && since[String(u.id)] && ` · sent ${whenRel(since[String(u.id)])}`}
                            </div>
                            {u.bio && <p className="sm" style={{ margin: "6px 0 10px" }}>{u.bio}</p>}
                            <FriendButton me={me} them={u.id} rel={rel} demo={demo} onDone={reload} big />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="sm mut">
                      {rel === "received" ? "No pending requests." : rel === "sent" ? "You haven't sent any requests." : rel === "friends" ? "No friends yet. When someone accepts your request, they show up here." : "You're connected with everyone!"}
                    </p>
                  )}
                </section>
              );
            })}
          </>
        );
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
        friendCount: 0,
      };
    }
    const [person, posts, rels, friends] = await Promise.all([
      sb.from("profiles").select("*").eq("id", id).maybeSingle(),
      postQuery().eq("author", id).eq("status", "approved").order("created_at", { ascending: false }),
      loadRels(me.id),
      sb.from("follows").select("follower", { count: "exact", head: true }).or(`follower.eq.${id},following.eq.${id}`).eq("status", "accepted"),
    ]);
    if (person.error) throw person.error;
    if (!person.data) throw new Error("Person not found.");
    return { person: person.data, posts: withLiked(must(posts), me.id), rels, friendCount: friends.count || 0 };
  }, [id, demo, me.id]);
  return (
    <Wait s={s}>{({ person, posts, rels, friendCount }) => (
      <>
        <div className="cover">
          <Avatar name={person.full_name} url={person.avatar_url} size={112} />
          <div>
            <h1>{person.full_name}</h1>
            <p className="mut">{person.dept || roleLabel[person.role]} · {friendCount} friend{friendCount === 1 ? "" : "s"}</p>
            {rels[String(person.id)] === "received" && <p className="sm">{person.full_name.split(" ")[0]} sent you a friend request.</p>}
            {String(person.id) !== String(me.id) && <FriendButton me={me} them={person.id} rel={rels[String(person.id)]} demo={demo} onDone={reload} big />}
          </div>
        </div>
        {person.bio && <div className="card"><h3>About</h3><p style={{ margin: 0 }}>{person.bio}</p></div>}
        <h2>Posts</h2>
        {posts.length ? posts.map((p) => (
          <PostCard key={p.id} p={p} me={me} demo={demo} onDone={reload} />
        )) : <Empty title="No posts yet" body="When they write something, it shows here." />}
      </>
    )}</Wait>
  );
}

export function Profile({ me, prof, onSaved, demo, onExitPreview }) {
  const [f, setF] = useState({ full_name: prof.full_name || "", dept: prof.dept || "", bio: prof.bio || "", interests: (prof.interests || []).join(", ") });
  const [saved, setSaved] = useState(false);
  const [uploading, setUploading] = useState(false);
  const pick = useRef(null);
  const set = (k) => (e) => { setSaved(false); setF({ ...f, [k]: e.target.value }); };
  const [s, reload] = useLoad(async () => {
    if (demo) return demoPosts().filter((p) => p.profiles?.full_name === prof.full_name);
    const posts = await postQuery().eq("author", me.id).order("created_at", { ascending: false });
    return withLiked(must(posts), me.id);
  }, [demo, me.id]);
  async function save() {
    if (previewOnly(demo)) return;
    if (!f.full_name.trim()) return fail(new Error("Your name can't be empty."));
    const { error } = await sb.from("profiles").update({
      full_name: f.full_name.trim(), dept: f.dept.trim(), bio: f.bio.trim(),
      interests: f.interests.split(",").map((x) => x.trim()).filter(Boolean),
    }).eq("id", me.id);
    if (error) return fail(error);
    setSaved(true); onSaved();
  }
  async function setPhoto(url) {
    const { error } = await sb.from("profiles").update({ avatar_url: url }).eq("id", me.id);
    if (error) throw error;
    onSaved();
    reload();
  }
  async function choosePhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || previewOnly(demo)) return;
    setUploading(true);
    try {
      await setPhoto(await uploadImage("avatars", me.id, file, 600));
    } catch (err) {
      fail(err);
    } finally {
      setUploading(false);
    }
  }
  async function removePhoto() {
    if (previewOnly(demo) || !window.confirm("Remove your profile photo?")) return;
    try { await setPhoto(null); } catch (err) { fail(err); }
  }
  return (
    <>
      <div className="cover">
        <button type="button" className="avatar-edit" onClick={() => pick.current?.click()} disabled={uploading} aria-label="Change profile photo">
          <Avatar name={f.full_name} url={prof.avatar_url} size={112} />
          <span className="avatar-cam">{uploading ? "…" : "📷"}</span>
        </button>
        <input ref={pick} type="file" accept="image/*" hidden onChange={choosePhoto} />
        <div>
          <h1>{f.full_name || "You"}</h1>
          <p className="mut">{f.dept || roleLabel[prof.role]}</p>
          <button type="button" className="btn s" onClick={() => pick.current?.click()} disabled={uploading}>
            {uploading ? "Uploading…" : prof.avatar_url ? "Change photo" : "Add profile photo"}
          </button>{" "}
          {prof.avatar_url && <button type="button" className="btn s g" onClick={removePhoto}>Remove photo</button>}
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
        <label className="lbl" htmlFor="pf-int">Interests (comma separated)</label>
        <input id="pf-int" value={f.interests} onChange={set("interests")} />
        <button className="btn" onClick={save}>Save</button>{" "}
        <button className="btn g" onClick={() => (demo ? onExitPreview?.() : sb.auth.signOut())}>{demo ? "Leave preview" : "Log out"}</button>
        {saved && <span className="ok"> Saved.</span>}
      </div>
      <h2>Your posts</h2>
      <Wait s={s}>{(posts) => posts.length ? posts.map((p) => (
        <PostCard key={p.id} p={p} me={me} demo={demo} onDone={reload} />
      )) : <Empty title="You haven't posted yet" body="Post from Home and it will show here." />}</Wait>
    </>
  );
}
