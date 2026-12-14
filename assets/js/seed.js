// Sample content for preview mode, and the starting content for Supabase.
// Draft text: the real content gets written later in the editor.

export const CLUSTERS = {
  sell: { name: "Selling" },
  build: { name: "Building" },
  make: { name: "Making" },
};

// The two looks, and the colour sets that can go with either one.
export const LOOKS = {
  a: { name: "Frosted map", note: "The graph floats behind everything, under frosted glass." },
  b: { name: "Smoked poster", note: "Giant outlined type, grain and sharp edges." },
};
export const PALETTES = {
  frosted: { name: "Frosted", sell: "#ffb547", build: "#6ee7ff", make: "#ff6bd6" },
  smoked: { name: "Smoked", sell: "#ff5b37", build: "#5b86ff", make: "#e9e2d0" },
  daylight: { name: "Daylight", sell: "#ff7a00", build: "#2f6bff", make: "#ff2e88" },
};

// Where the graph starts for every visitor, and the range of each slider.
export const GRAPH_DEFAULTS = { arrows: false, fade: 0, size: 1, thick: 1, centre: 0.5, repel: 10, lforce: 1, dist: 80, open: true };
export const GRAPH_DISPLAY = [
  { k: "fade", l: "Text fade threshold", min: -3, max: 3, step: 0.1, f: 1 },
  { k: "size", l: "Node size", min: 0.3, max: 3, step: 0.05, f: 2 },
  { k: "thick", l: "Link thickness", min: 0.2, max: 5, step: 0.05, f: 2 },
];
export const GRAPH_FORCES = [
  { k: "centre", l: "Centre force", min: 0, max: 1, step: 0.01, f: 2 },
  { k: "repel", l: "Repel force", min: 0, max: 20, step: 0.1, f: 1 },
  { k: "lforce", l: "Link force", min: 0, max: 1, step: 0.01, f: 2 },
  { k: "dist", l: "Link distance", min: 30, max: 300, step: 1, f: 0 },
];

export const KINDS = {
  work: "Work",
  project: "Project",
  writing: "Writing",
  making: "Making",
  skill: "Skill",
};

export const seedSettings = {
  name: "Angad Dhiman",
  headline: "I learn things by ==selling them first==.",
  intro:
    "Field sales, honey, cold email, event logistics, essays at 2 a.m. This is the whole map: the work, the side builds, the stories, and the threads between them.",
  location: "Pune, India",
  status: "Open to new work in 2027",
  contact_title: "Got something worth selling?",
  contact_text: "I reply to every message. The fastest way in is a DM on Instagram.",
  links: [
    { label: "DM on Instagram", url: "https://www.instagram.com/dhimanangad24/" },
    { label: "LinkedIn", url: "https://www.linkedin.com/in/dhimanangad24" },
  ],
  look: "a",
  colors: { name: "frosted" },
  graph: {},
  resume: { url: "", name: "", size: 0, updated: "", show: true, label: "Resume" },
};

const n = (id, title, kind, cluster, role, timeframe, summary, story, tags = [], links = [], extra = {}) => ({
  id, title, kind, cluster, role, timeframe, summary, story, tags, links,
  images: [], public: true, highlight: false, sort: 0, ...extra,
});

export const seedNodes = [
  n("me", "Angad Dhiman", "me", "sell", "", "", "", ""),

  n("moonshine", "Moonshine Honey Project", "work", "sell",
    "Founder's office · sales and operations", "2025 – 2026",
    "A craft-honey brand that ran on “whatever comes our way”. I gave it a route, a funnel and ==168 paying customers== in six months.",
    "The brief was one line: handle the whole brand.\n\nSo I drove samples to Goa and closed the owner across the counter. Then Pune, Bangalore, Mumbai. Honey sells in a chef's hand, not in a DM.\n\n- 168 B2B customers billed, about 10.2 tonnes moved\n- Courier costs cut from ₹1.1L to ₹60k a month\n- An FSSAI manufacturing licence, from facility hunt to filing\n\nWhen a supplier sent 750 g jars instead of 500 g, I ran the numbers before reacting. Keeping them was worth ₹2.25L.",
    ["B2B", "Field sales", "Food & beverage"], [{ label: "Case study", url: "" }], { sort: 1, highlight: true }),

  n("impact-engine", "The Impact Engine", "work", "sell",
    "First business development hire", "2025",
    "Arrived to no playbook. Left one behind that the next hire still runs on.",
    "There was no tracker, no list and no process. Just a mandate: get meetings.\n\nI built ideal customer profiles across F&B, D2C and hospitality, a tool stack a non-technical founder could run, and a daily rhythm written down as an SOP.\n\nThe deliverable wasn't a pipeline. It was a process that outlived me.",
    ["Outbound", "Apollo", "Playbooks"], [], { sort: 2 }),

  n("yelloskye", "YelloSKYE", "work", "make",
    "Business development and content", "2024 – 2025",
    "A drone startup that needed a voice. I wrote its systems, and the job description for whoever came next.",
    "Social media SOPs, an influencer plan, a seat at industry events, and the hiring brief for a full-time social lead.\n\nThe most useful thing I made there wasn't a post. It was the way posts get made.",
    ["Content", "Drones", "SOPs"], [], { sort: 3 }),

  n("dhiman-industries", "Dhiman Industries", "work", "build",
    "Operations and purchasing · apprenticeship", "2024",
    "The family factory, from the shop floor up: vendors, machines, and the art of the hard bargain.",
    "Placeholder story. What the floor taught you that a classroom couldn't.",
    ["Manufacturing", "Purchasing"], [], { sort: 4 }),

  n("karo-4", "Karo 4", "project", "build",
    "Logistics and sponsorship", "2024",
    "A hundred strangers, twenty cars, one city. Workshops across Pune and ₹1.7L raised from six sponsors.",
    "Selling an idea nobody has seen before is its own sport. Karo put 100 people into 20 cars and moved them between latte art, zine-making and storytelling across the city.\n\nI ran the logistics and brought in six sponsors. When people arrived late, we hand-delivered their goody bags anyway.",
    ["Events", "Sponsorship"], [], { sort: 1 }),

  n("fruitbox", "Kickstart to Fruitbox", "project", "sell",
    "Founder", "2023",
    "₹10,000 turned into ₹40,000 in three weeks. Nimbu paani, brownies, then a fruit-box business.",
    "Placeholder story. The first time selling stopped being theory.",
    ["Street sales", "D2C"], [], { sort: 2 }),

  n("murder-mystery", "Murder Mystery funnel", "project", "build",
    "Growth and automation", "2023 – 2024",
    "A ticketed event sold almost entirely on WhatsApp, with landing pages and automations doing the follow-up.",
    "Placeholder story. Brevo, IFTTT, and a funnel from first message to seat.",
    ["Automation", "WhatsApp"], [], { sort: 3 }),

  n("momentum", "Momentum", "project", "build",
    "Product", "2024",
    "A productivity product designed in 17 days, from research to a co-working go-to-market pitch.",
    "Placeholder story.", ["Product"], [], { sort: 4 }),

  n("stahl", "Stahl gifting playbook", "project", "sell",
    "Retail and B2B", "2024 – 2025",
    "An experiential store concept for a premium cookware brand, then a corporate-gifting playbook to sell through HR.",
    "Placeholder story.", ["Retail", "Corporate gifting"], [], { sort: 5 }),

  n("blaze", "Blaze Hackathon", "project", "build",
    "1st runner-up", "2024",
    "Two days, one product, one go-to-market plan. Second place at FLAME.",
    "Placeholder story.", ["Competition"], [], { sort: 6 }),

  n("weight-of-a-soul", "The Weight of a Soul", "writing", "make",
    "Essay", "2025",
    "A 1907 experiment claimed the soul weighs 21 grams. I found my own answer somewhere else.",
    "", ["Essay"], [{ label: "Read on Medium", url: "https://medium.com/@dhimanangad24/the-weight-of-a-soul-02cebe72e7dc" }], { sort: 1 }),

  n("clarity", "Clarity in the chaos of ambition", "writing", "make",
    "Essay", "2025",
    "Chasing the life I want while living the one I'm expected to. A note to the version of me at the end of the road.",
    "", ["Essay"], [{ label: "Read the essay", url: "https://letsenterprise.in/how-can-i-find-clarity-in-the-chaos-of-ambition/" }], { sort: 2 }),

  n("stillness", "A Strange Stillness", "writing", "make",
    "Essay", "2024",
    "My first solo trip. I waited for the rush. It never came, and something better did.",
    "", ["Travel", "Essay"], [{ label: "Read on Medium", url: "https://medium.com/@dhimanangad24/a-strange-stillness-ea38e3140e45" }], { sort: 3 }),

  n("music", "Music and stage", "making", "make",
    "Guitar, vocals, acting", "Ongoing",
    "Trained at Trinity College London. Still the thing I do when nobody is paying.",
    "Placeholder story. Covers, recordings, the stage.", ["Guitar", "Vocals"], [{ label: "Watch", url: "" }], { sort: 4 }),

  n("next", "Next chapter", "project", "build",
    "Hidden draft", "2027",
    "A node you are still writing. Hidden nodes stay off the public site.",
    "", [], [], { sort: 9, public: false }),

  n("s-field", "Field sales", "skill", "sell", "", "", "Closing in person, from street stalls to chef tastings.", ""),
  n("s-outbound", "Outbound systems", "skill", "sell", "", "", "Lists, sequences and trackers that run without me.", ""),
  n("s-numbers", "Unit economics", "skill", "build", "", "", "Every escalation comes with the math attached.", ""),
  n("s-ops", "Operations", "skill", "build", "", "", "Logistics, vendors, SOPs.", ""),
  n("s-story", "Storytelling", "skill", "make", "", "", "The thread through essays, content and pitches.", ""),
];

export const seedEdges = [
  ["me", "moonshine"], ["me", "impact-engine"], ["me", "yelloskye"], ["me", "dhiman-industries"],
  ["me", "karo-4"], ["me", "fruitbox"], ["me", "weight-of-a-soul"], ["me", "music"], ["me", "next"],
  ["moonshine", "s-field"], ["moonshine", "s-numbers"], ["moonshine", "s-ops"],
  ["impact-engine", "s-outbound"], ["yelloskye", "s-story"], ["yelloskye", "s-outbound"],
  ["dhiman-industries", "s-ops"], ["dhiman-industries", "s-numbers"],
  ["karo-4", "s-ops"], ["karo-4", "s-field"], ["fruitbox", "s-field"], ["fruitbox", "stahl"],
  ["murder-mystery", "s-outbound"], ["murder-mystery", "karo-4"], ["momentum", "blaze"], ["momentum", "s-numbers"],
  ["stahl", "s-field"], ["blaze", "s-story"],
  ["weight-of-a-soul", "s-story"], ["clarity", "s-story"], ["stillness", "s-story"], ["clarity", "stillness"],
  ["music", "s-story"], ["weight-of-a-soul", "clarity"],
];
