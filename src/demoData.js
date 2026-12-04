const ago = (days) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(11, 20, 0, 0);
  return d.toISOString();
};
const soon = (days, hour = 18) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

export const DEMO_ME = { id: "demo-alex" };
export const DEMO_PROF = {
  id: "demo-alex",
  full_name: "Alex Rivera",
  role: "counsellor",
  verified: true,
  dept: "Student counselling",
  bio: "I help students and families with applications, stress and the year after school.",
  interests: ["wellbeing", "careers", "mentors"],
};

const P = {
  priya: { full_name: "Priya Nair", role: "graduate" },
  james: { full_name: "James Okonkwo", role: "professor" },
  elena: { full_name: "Elena Vasquez", role: "counsellor" },
  samir: { full_name: "Samir Patel", role: "graduate" },
  aisha: { full_name: "Aisha Rahman", role: "student" },
  tom: { full_name: "Tom Álvarez", role: "graduate" },
  alex: { full_name: "Alex Rivera", role: "counsellor" },
};

export const people = [
  { id: "p-priya", full_name: "Priya Nair", role: "graduate", dept: "Computer Science, class of 2022", bio: "Product engineer. I help with internships, first jobs, and the messy bit between school and work.", interests: ["internships", "software", "first-gen"], verified: true },
  { id: "p-james", full_name: "James Okonkwo", role: "professor", dept: "Economics", bio: "I teach introductory economics and supervise dissertations. Office hours are for the questions you think are too small.", interests: ["applications", "research", "writing"], verified: true },
  { id: "p-elena", full_name: "Elena Vasquez", role: "counsellor", dept: "Student counselling", bio: "Confidential conversations about stress, applications, and what happens after results day.", interests: ["wellbeing", "careers", "parents"], verified: true },
  { id: "p-samir", full_name: "Samir Patel", role: "graduate", dept: "Medicine, class of 2019", bio: "Junior doctor. Happy to talk about admissions tests, interviews, and whether medicine is actually for you.", interests: ["medicine", "interviews", "volunteering"], verified: true },
  { id: "p-aisha", full_name: "Aisha Rahman", role: "student", dept: "Second year, History", bio: "I write for the college paper and run the debating society.", interests: ["writing", "history", "debate"], verified: true },
  { id: "p-tom", full_name: "Tom Álvarez", role: "graduate", dept: "Architecture, class of 2021", bio: "I work at a small studio. Portfolio reviews welcome, especially if you think yours is not ready.", interests: ["portfolios", "design", "cities"], verified: true },
];

export const blogs = [
  {
    id: "b1", author: "p-priya", kind: "blog", status: "approved", topic: "First year", created_at: ago(4),
    title: "The quiet panic of the first week away",
    body: "Nobody tells you that the hard part is not the lectures. It is the Sunday evening when the corridor is too loud and you cannot work out who to sit with at dinner.\n\nI lasted three days before I rang home and pretended I was fine. I was not. What helped was a graduate from this school who said: go to one society in the first fortnight, even if you leave after twenty minutes. I went to the hiking club. I still hate hills. I did not feel invisible after that.\n\nIf you are packing this summer, pack the boring things — a mug, a lamp, the phone number of someone a year ahead. The rest you can buy.",
    profiles: P.priya, replies: [{ count: 3 }],
  },
  {
    id: "b2", author: "p-aisha", kind: "blog", status: "approved", topic: "Asking for help", created_at: ago(11),
    title: "I failed a paper and then I asked for help",
    body: "The first mark I got at university was a 42. I hid it. I told my parents the course was going well. I started skipping the seminar because I could not face the room.\n\nA professor here — you will know who — asked me to stay after class. Not a lecture about effort. A question: what did you actually not understand? We went through the essay line by line. The next paper was a 64. Not a miracle. A conversation.\n\nIf you are in that hole: tell someone at school before you tell anyone on the internet. That is what this place is for.",
    profiles: P.aisha, replies: [{ count: 5 }],
  },
  {
    id: "b3", author: "p-tom", kind: "blog", status: "approved", topic: "Work", created_at: ago(18),
    title: "What industry actually wanted from my degree",
    body: "Recruiters did not ask me to recite theory. They asked: can you explain a messy problem to a person who does not care about your course code?\n\nThe portfolio that got me the job was three pages: one studio project, one summer repairing a community hall, one paragraph about a mistake. I wish I had started that folder in year twelve, not the week before interviews.\n\nI will read portfolios if you send a request. Be specific about what you want looked at.",
    profiles: P.tom, replies: [{ count: 2 }],
  },
];

export const discussions = [
  {
    id: "d1", kind: "discussion", status: "approved", topic: "Applications", created_at: ago(2),
    title: "Is a gap year a bad look for applications?",
    body: "I want a year to work and sit the admissions tests properly. A teacher said universities will think I am not serious. Has anyone here taken a year and still got in?",
    profiles: P.aisha, replies: [{ count: 4 }],
  },
  {
    id: "d2", kind: "discussion", status: "approved", topic: "Housing", created_at: ago(6),
    title: "Anyone commuting from the north side next term?",
    body: "Rents near campus jumped again. I can do a 40-minute bus if there is a group to travel with in the dark. Looking for two people on the same route.",
    profiles: P.aisha, replies: [{ count: 1 }],
  },
  {
    id: "d3", kind: "discussion", status: "approved", topic: "Medicine", created_at: ago(9),
    title: "How early did you start UCAT practice?",
    body: "Everyone online says six months. That cannot be right for a full timetable. What did people here actually do?",
    profiles: P.samir, replies: [{ count: 2 }],
  },
];

export const replies = {
  b1: [
    { id: "r1", author: "p-elena", body: "This is the message I wish every leaver heard. If the first fortnight is rocky, come to drop-in on Fridays — no appointment.", created_at: ago(3), profiles: P.elena },
    { id: "r2", author: "p-aisha", body: "The hiking club line made me laugh. I am packing the mug.", created_at: ago(3), profiles: P.aisha },
    { id: "r3", author: "demo-alex", body: "We will pin a 'first fortnight' list on Resources this week.", created_at: ago(2), profiles: P.alex },
  ],
  b2: [
    { id: "r4", author: "p-james", body: "Stay after class. That is the whole job.", created_at: ago(10), profiles: P.james },
  ],
  b3: [
    { id: "r5", author: "p-priya", body: "Same in software. One real project beats ten certificates.", created_at: ago(17), profiles: P.priya },
  ],
  d1: [
    { id: "r6", author: "p-priya", body: "I took a year, worked in a shop, sat the tests in January. My offer was unconditional. Be ready to say what the year was for — not that you were lost.", created_at: ago(1), profiles: P.priya },
    { id: "r7", author: "p-james", body: "Admissions tutors read thousands of forms. A year with a purpose is ordinary and fine. A year you cannot explain is the problem.", created_at: ago(1), profiles: P.james },
  ],
  d2: [
    { id: "r8", author: "p-tom", body: "I did that commute for two years. Message me and I will share the route that actually runs on time.", created_at: ago(5), profiles: P.tom },
  ],
  d3: [
    { id: "r9", author: "p-samir", body: "I did twelve weeks, an hour after dinner, not six months. Official mocks only. Sleep mattered more than a second question bank.", created_at: ago(8), profiles: P.samir },
  ],
};

export const events = [
  { id: "e1", title: "Careers night: jobs that are not the obvious ones", location: "Great Hall, and a Zoom link the day before", description: "Graduates in public health, studios, start-ups and the civil service. Short talks, then tables. Come with one question written down.", starts_at: soon(5, 18), event_rsvps: [{ count: 24 }] },
  { id: "e2", title: "Counselling drop-in", location: "West wing, room 12", description: "No appointment. Fifteen-minute conversations about applications, sleep, or the thing you have not told anyone yet.", starts_at: soon(2, 16), event_rsvps: [{ count: 8 }] },
  { id: "e3", title: "Alumni dinner, class of 2016–2022", location: "Dining hall", description: "A proper meal, no speeches longer than four minutes. Partners welcome. Tell us about dietary needs when you RSVP.", starts_at: soon(21, 19), event_rsvps: [{ count: 41 }] },
];

export const jobs = [
  { id: "j1", kind: "internship", title: "Summer research assistant", company: "Department of Economics", description: "Six weeks, paid. You will clean a dataset of household surveys and write a two-page note. Useful if you are curious about research without committing to a PhD.", url: "https://example.edu/econ-ra", created_at: ago(3), status: "approved", profiles: P.james },
  { id: "j2", kind: "internship", title: "City council summer internship", company: "Civic Office", description: "Policy briefings, site visits, one public-facing project. Open to year 12 and first-year undergraduates from this school.", url: null, created_at: ago(8), status: "approved", profiles: P.elena },
  { id: "j3", kind: "job", title: "Studio junior", company: "Álvarez & Co.", description: "Part-time, in town. Model-making, drawings, and the unglamorous work of a small office. Portfolio of three pages, not thirty.", url: "https://example.com/studio", created_at: ago(14), status: "approved", profiles: P.tom },
];

export const resources = [
  { id: "res1", author: "p-elena", title: "Personal statement checklist", topic: "Applications", description: "One page. What to cut, what to keep, and when to stop editing.", url: "https://example.edu/statement", profiles: P.elena },
  { id: "res2", author: "p-priya", title: "Scholarship calendar", topic: "Money", description: "Deadlines for the next twelve months, including the ones that close before results day.", url: "https://example.edu/funding", profiles: P.priya },
  { id: "res3", author: "p-elena", title: "Wellbeing and emergency contacts", topic: "Health", description: "School counselling hours, out-of-hours lines, and what to do if a friend is not safe.", url: "https://example.edu/wellbeing", profiles: P.elena },
];

export const follows = ["p-priya", "p-samir"];

export const pendingPosts = [
  { id: "pend1", kind: "blog", title: "Why I came back to teach", body: "Draft for the leavers. I left for industry and returned. Still editing the middle.", profiles: { full_name: "James Okonkwo" } },
];
export const pendingJobs = [
  { id: "pendj", kind: "internship", company: "City hospital", title: "Ward volunteer coordinator (summer)", description: "Need a student who can timetable twelve volunteers. Not clinical work.", profiles: { full_name: "Samir Patel" } },
];
export const pendingPeople = [
  { id: "pendu", full_name: "Noah Kim", role: "student", dept: "Lower sixth" },
];

export const inbox = [
  { id: "q1", message: "I have an interview at two medical schools in the same week and I am spinning. Could we talk for twenty minutes about how you prepared?", status: "pending", profiles: { full_name: "Aisha Rahman" } },
];

export function allPosts() {
  return [...blogs, ...discussions];
}

export function fillIfEmpty(live, fallback, keys) {
  const out = { ...live };
  for (const k of keys || Object.keys(fallback)) {
    if (Array.isArray(out[k]) && out[k].length === 0 && fallback[k]) out[k] = fallback[k];
  }
  return out;
}
