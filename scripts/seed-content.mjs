// Adds welcome / how-to posts as the seeded users. Safe to re-run: skips titles that already exist.
// Usage: node scripts/seed-content.mjs   (reads VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY from .env)
import { createClient } from "@supabase/supabase-js";
import fs from "fs";

const env = Object.fromEntries(
  fs.readFileSync(".env", "utf8").split("\n").filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim()])
);
const PASSWORD = "Campus123!";
const users = {
  priya: "priya.nair@campus.edu",
  james: "james.okonkwo@campus.edu",
  elena: "elena.vasquez@campus.edu",
  samir: "samir.patel@campus.edu",
  aisha: "aisha.rahman@campus.edu",
  tom: "tom.alvarez@campus.edu",
};

const posts = [
  {
    by: "elena", topic: "Welcome",
    title: "Welcome to Alumni Connect 👋",
    body: "Welcome to Alumni Connect 👋\n\nThis is our college network: current students, alumni and staff in one place. Think of it as the noticeboard, the careers office and the corridor chat rolled into one.\n\nWhat you can do here:\n• Share a question or an update from \"What's on your mind?\" at the top of Home\n• Press \"Add friend\" on anyone, whether they're a student, a graduate or staff\n• Comment and like to help each other out\n\nSay hi below. Tell us what you study, or where you ended up after graduating!",
    comments: [
      ["aisha", "Hi all! Second year History. I write for the college paper, so expect interview requests 😄"],
      ["priya", "Class of 2022, Computer Science. I'm a product engineer now. Happy to help with internships."],
      ["tom", "Architecture, class of 2021. I run a small studio in town. Portfolio questions welcome."],
    ],
    likes: ["priya", "james", "samir", "aisha", "tom"],
  },
  {
    by: "james", topic: "How to",
    title: "How to find a mentor here (takes 2 minutes)",
    body: "How to find a mentor here (takes 2 minutes)\n\n1. Open Friends in the top bar to see everyone on the network.\n2. Each card shows their course or job and a short bio.\n3. Press \"Add friend\" on anyone who has done what you want to do.\n4. Open their profile, read their wall, and comment on one of their posts.\n\nMost graduates joined specifically to help, so don't be shy. A short, specific question gets the best answer.",
    comments: [
      ["aisha", "Just did this and added Priya and Tom 🙌"],
      ["priya", "+1 on specific questions. \"How did you prepare for X?\" beats \"any advice?\" every time."],
    ],
    likes: ["elena", "aisha", "priya", "samir"],
  },
  {
    by: "priya", topic: "Careers",
    title: "Ask me anything: landing a first tech job",
    body: "Ask me anything: landing a first tech job\n\nI graduated in Computer Science in 2022 and now work as a product engineer. Things I wish I'd known in second year:\n• Your first internship doesn't have to be at a famous company. It just has to teach you a lot.\n• Have two or three projects you can talk about for five minutes each.\n• Ask for feedback after every interview, even the ones that go badly.\n\nDrop your questions in the comments. I'll answer every evening this week.",
    comments: [
      ["aisha", "Is it too late to switch into tech from a History degree?"],
      ["priya", "@Aisha not at all! Two people on my team studied humanities. Start with one small project and post it here, and we'll give you feedback."],
    ],
    likes: ["james", "samir", "aisha", "tom"],
  },
  {
    by: "tom", topic: "Events",
    title: "Free portfolio reviews: first Saturday of every month",
    body: "Free portfolio reviews: first Saturday of every month\n\nI'm opening the studio for portfolio reviews, 10am to 1pm. It's open to anyone applying for architecture, design or art courses, and to students who want a second opinion.\n\nBring whatever you have, even if you think it isn't ready yet. That's exactly the point.\n\nComment below if you're coming so I know how much coffee to buy ☕",
    comments: [["aisha", "My friend in Year 13 is applying for architecture. Sending her this!"], ["elena", "This is brilliant, Tom. I'll share it at Friday drop-in."]],
    likes: ["elena", "aisha", "priya"],
  },
  {
    by: "samir", topic: "Medicine",
    title: "Thinking about medicine? Read this first",
    body: "Thinking about medicine? Read this first\n\nI'm a junior doctor (class of 2019). The question I get most is \"how do I know it's for me?\" My honest answer: spend time with real patients before you apply. Volunteer at a care home, shadow a GP, or work a summer as a healthcare assistant.\n\nIf you're applying this year, comment with where you're at (UCAT, personal statement, interviews) and I'll point you to what helped me.",
    comments: [["aisha", "My cousin is starting her UCAT prep. Can she message you here?"], ["samir", "@Aisha of course. Tell her to add me as a friend and post her question on my wall."]],
    likes: ["james", "elena", "priya"],
  },
  {
    by: "aisha", topic: "Introductions",
    title: "Hi, I'm Aisha 👋 How to get started here",
    body: "Hi, I'm Aisha 👋 How to get started here\n\nI joined last week, and here's what worked for me:\n1. Fill in your profile (Me → Edit profile) so people know who you are.\n2. Add five friends from Friends. Pick a mix of students, graduates and staff.\n3. Write a short intro post like this one.\n4. Leave one helpful comment a day.\n\nWithin a few days I'd had three people offer to read my essays. Give it a try!",
    comments: [
      ["james", "Great guide, Aisha. Pinning this in my head for the next intro lecture."],
      ["elena", "Welcome! And if anything gets stressful, Friday drop-in is always open."],
    ],
    likes: ["james", "elena", "tom", "priya"],
  },
  {
    by: "james", topic: "Study",
    title: "Office hours are now bookable here",
    body: "Office hours are now bookable here\n\nI'm trying something new this term: if you have a question about economics, essays or applications, comment on this post and I'll reply with a time slot.\n\nNo question is too small. The students who come to office hours aren't the ones who are behind; they're the ones who end up ahead.",
    comments: [["aisha", "Could I come about the economic history essay? Tuesday works."], ["james", "@Aisha Tuesday at 2pm, room E14. See you then."]],
    likes: ["aisha", "elena", "samir"],
  },
  {
    by: "elena", topic: "Wellbeing",
    title: "Exam season check-in 💛",
    body: "Exam season check-in 💛\n\nIf you're feeling the pressure right now, you're not the only one. Three things that genuinely help:\n• Study in 50-minute blocks with a real break (outside, not on your phone).\n• Eat a proper meal before every exam.\n• Talk to someone. A friend, a tutor, or me at Friday drop-in, 12 to 3pm, Student Centre room 4.\n\nReply with what's helping you this week. Someone else might need the idea.",
    comments: [["aisha", "A walk round the lake between revision blocks has saved me this term."], ["samir", "Sleep beats an all-nighter every single time. Speaking as someone who tried both."]],
    likes: ["aisha", "samir", "priya", "tom", "james"],
  },
  {
    by: "priya", topic: "Jobs",
    title: "My team is hiring two graduate engineers",
    body: "My team is hiring two graduate engineers\n\nWe're looking for two graduate software engineers to start in September 2027. You don't need a CS degree; you need to show you can build things and learn quickly.\n\nComment \"interested\" and add me as a friend. I'll share the referral link and review your CV before you apply.",
    comments: [["aisha", "interested! Does a History graduate with a coding portfolio count?"], ["priya", "@Aisha absolutely. Send me the portfolio link once you've added me."]],
    likes: ["tom", "james", "aisha"],
  },
  {
    by: "aisha", topic: "Events",
    title: "Debate night: Should university be free? Wed 7pm, Main Hall",
    body: "Debate night: Should university be free? Wed 7pm, Main Hall\n\nThe debating society is hosting an open debate, and alumni are very welcome to come back and argue! Prof. Okonkwo has kindly agreed to chair.\n\nComment if you'd like to speak for or against. Five minutes each, and nobody gets heckled (much).",
    comments: [["james", "Happy to chair. I'll bring the stopwatch and stay strictly neutral 😉"], ["tom", "I'll argue against, just to make it interesting."]],
    likes: ["james", "tom", "elena", "priya", "samir"],
  },
  {
    by: "samir", topic: "Medicine",
    title: "Mock interview practice for medicine applicants",
    body: "Mock interview practice for medicine applicants\n\nA few of us junior doctors are running 20-minute mock interviews over video in January: ethics scenarios, \"why medicine?\" and the role-play stations.\n\nIf you have an interview coming up, comment with your rough dates and I'll match you with someone.",
    comments: [["elena", "Thank you, Samir. I'll point the applicants I see your way."]],
    likes: ["elena", "james", "aisha"],
  },
  {
    by: "james", topic: "Opportunities",
    title: "Paid research assistant role: summer 2027",
    body: "Paid research assistant role: summer 2027\n\nThe economics department has a six-week paid summer role. You'll help clean a household survey dataset and write a short two-page note on what you found.\n\nIt's ideal if you're curious about research and want to try it without committing to a PhD. Any degree is welcome. Comment below and I'll send the details.",
    comments: [["aisha", "Is this open to second years?"], ["james", "@Aisha yes, second and third years both."]],
    likes: ["aisha", "priya", "samir"],
  },
];

const clients = {};
const ids = {};
async function as(who) {
  if (clients[who]) return clients[who];
  const sb = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { data, error } = await sb.auth.signInWithPassword({ email: users[who], password: PASSWORD });
  if (error) throw new Error(`${who}: ${error.message}`);
  ids[who] = data.user.id;
  return (clients[who] = sb);
}

const reader = await as("elena");
const { data: existing } = await reader.from("posts").select("id,title");
const have = new Set((existing || []).map((p) => p.title));

for (const p of posts) {
  if (have.has(p.title)) { console.log("skip:", p.title); continue; }
  const sb = await as(p.by);
  const { data, error } = await sb.from("posts").insert({ kind: "blog", title: p.title, body: p.body, topic: p.topic, status: "approved" }).select("id").single();
  if (error) throw new Error(`${p.title}: ${error.message}`);
  for (const [who, body] of p.comments) {
    const r = await (await as(who)).from("replies").insert({ post_id: data.id, body });
    if (r.error) console.warn("comment:", r.error.message);
  }
  for (const who of p.likes) {
    const r = await (await as(who)).from("post_likes").insert({ post_id: data.id, user_id: ids[who] });
    if (r.error) console.warn("like:", r.error.message);
  }
  console.log("posted:", p.title);
}

for (const [a, b] of [["aisha", "tom"], ["aisha", "priya"], ["aisha", "samir"], ["priya", "james"], ["tom", "elena"], ["elena", "aisha"]]) {
  const c = await as(a);
  await as(b);
  await c.from("follows").upsert({ follower: ids[a], following: ids[b] }, { onConflict: "follower,following", ignoreDuplicates: true });
}
console.log("done");
