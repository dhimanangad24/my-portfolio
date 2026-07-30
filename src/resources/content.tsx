import { About, Blog, Gallery, Home, Newsletter, Person, Social, Work } from "@/types";

const person: Person = {
  firstName: "Angad Singh",
  lastName: "Dhiman",
  name: `Angad Singh Dhiman`,
  role: "Sales & Operations Lead",
  avatar: "/images/avatar.jpeg",
  email: "dhimanangad24@gmail.com",
  location: "Asia/Kolkata", // IANA time zone identifier, drives the clock
  city: "Pune, India", // Human-readable location shown in the header
  languages: ["English", "Hindi"],
  locale: "en",
};

const newsletter: Newsletter = {
  display: false,
  title: "",
  description: "",
};

const social: Social = [
  {
    name: "LinkedIn",
    icon: "linkedin",
    link: "https://www.linkedin.com/in/dhimanangad24",
    essential: true,
  },
  {
    name: "Instagram",
    icon: "instagram",
    link: "https://www.instagram.com/dhimanangad24/",
    essential: false,
  },
  {
    name: "Email",
    icon: "email",
    link: `mailto:dhimanangad24@gmail.com`,
    essential: true,
  },
];

const home: Home = {
  path: "/",
  image: "/images/og/home.jpg",
  label: "Home",
  title: `${person.name}`,
  description: `Sales & operations lead who learned business by doing it, selling, shipping, and building real things.`,
  headline: <>Sales, systems, and figuring it out.</>,
  featured: {
    display: false,
    title: <></>,
    href: "",
  },
  subline: (
    <>
      I'm Angad, Sales & Operations Lead at the Moonshine Honey Project, where I run B2B sales and
      build the systems that turn a side project into a real business. Three years of shipping real
      work instead of sitting in classrooms.
    </>
  ),
};

const about: About = {
  path: "/about",
  label: "About",
  title: `About – ${person.name}`,
  description: `Meet ${person.name}, ${person.role} based in ${person.city}`,
  tableOfContent: {
    display: true,
    subItems: false,
  },
  avatar: {
    display: true,
  },
  calendar: {
    display: false,
    link: "",
  },
  intro: {
    display: true,
    title: "Introduction",
    description: (
      <>
        Angad is a Pune-based sales and operations lead who learned business by doing it, selling on
        the street, closing B2B accounts in person, and building the systems behind a growing honey
        brand. Over three years at Let's Enterprise he shipped events, products, and sales engines
        instead of sitting through lectures. He currently runs the Moonshine Honey Project like it's
        already his own.
      </>
    ),
  },
  work: {
    display: true,
    title: "Work Experience",
    experiences: [
      {
        company: "Moonshine Honey Project (Ronin Beverages)",
        timeframe: "Nov 2025 – Present",
        role: "Sales & Operations Lead, Founder's Office",
        achievements: [
          <>
            Built the B2B sales engine from scratch, billed 168 unique customers and moved ~10,200
            kg of honey across 769 order lines in six months, closing accounts in person from Goa to
            Bangalore to Mumbai.
          </>,
          <>
            Cut logistics costs by ~50% (₹1.1–1.2L → ₹60k per month) by re-tendering couriers, and
            held wastage under 2% against a ~5% industry norm.
          </>,
          <>
            Turned a supplier's error into the more profitable SKU, a ₹2.25L profit swing, by
            running the unit economics before reacting.
          </>,
          <>
            Took an FSSAI manufacturing licence from facility hunt to submission, and rebuilt the
            brand's website, D2C store, and new-product line.
          </>,
        ],
        images: [],
      },
      {
        company: "The Impact Engine",
        timeframe: "2025",
        role: "Business Development, First BD Hire",
        achievements: [
          <>
            Built the company's entire outbound sales playbook from zero as the first BD hire, ideal
            customer profiles, tooling (Apollo, LinkedIn), cold email, and a master tracker future
            hires still run on.
          </>,
        ],
        images: [],
      },
      {
        company: "YelloSKYE",
        timeframe: "2024 – 2025",
        role: "Business Development & Content Strategy",
        achievements: [
          <>
            Created the content and social-media SOPs for a drone-tech startup, built the influencer
            engagement strategy, and wrote the company's Social Media Manager job description.
          </>,
        ],
        images: [],
      },
      {
        company: "Dhiman Industries",
        timeframe: "2024",
        role: "Operations & Purchasing, Apprenticeship",
        achievements: [
          <>
            Ran purchasing and vendor negotiations and learned the family manufacturing business from
            the floor up, client interactions, maintenance, and day-to-day operations.
          </>,
        ],
        images: [],
      },
    ],
  },
  studies: {
    display: true,
    title: "Studies",
    institutions: [
      {
        name: "Savitribai Phule Pune University",
        description: <>BBA, Bachelor of Business Administration (2023 – 2026).</>,
      },
      {
        name: "Let's Enterprise (UG-MED)",
        description: (
          <>
            Undergraduate Program in Multidisciplinary Entrepreneurship Development, a three-year
            apprenticeship built entirely on real business projects (2023 – 2026).
          </>
        ),
      },
      {
        name: "Trinity College London",
        description: <>Trained in music and acting.</>,
      },
      {
        name: "CBRTI",
        description: <>Five-day beekeeping and honey-science course, self-initiated for product credibility.</>,
      },
    ],
  },
  technical: {
    display: true,
    title: "Skills",
    skills: [
      {
        title: "Sales & Business Development",
        description: (
          <>
            B2B field sales and tastings, cold outreach, account management, and closing in person.
            Grew a personal book of ~₹91k in six months across HoReCa and D2C.
          </>
        ),
        tags: [
          { name: "B2B Sales" },
          { name: "Field Sales" },
          { name: "Cold Outreach" },
          { name: "Account Management" },
        ],
        images: [],
      },
      {
        title: "Operations & Systems",
        description: (
          <>
            Logistics, inventory, vendor negotiation, and turning recurring chaos into SOPs. Building
            an MIS so the business runs on data, not memory.
          </>
        ),
        tags: [
          { name: "Logistics" },
          { name: "Inventory / MIS" },
          { name: "Vendor Negotiation" },
          { name: "Process SOPs" },
        ],
        images: [],
      },
      {
        title: "Numbers & Strategy",
        description: (
          <>
            Unit economics, pricing, and funnel design. Every escalation comes with the math attached
, options, not problems.
          </>
        ),
        tags: [
          { name: "Unit Economics" },
          { name: "Pricing" },
          { name: "Funnel Design" },
        ],
        images: [],
      },
      {
        title: "Brand & Growth",
        description: (
          <>
            D2C on Shopify, Google Business, email campaigns, copywriting, and new-product
            development from experiment to shelf.
          </>
        ),
        tags: [
          { name: "Shopify / D2C" },
          { name: "Copywriting" },
          { name: "Campaigns" },
        ],
        images: [],
      },
    ],
  },
};

const blog: Blog = {
  path: "/blog",
  label: "Field Notes",
  title: "Field notes on selling, building, and shipping.",
  description: `Lessons ${person.name} has picked up from real projects`,
};

const work: Work = {
  path: "/work",
  label: "Work",
  title: `Case studies – ${person.name}`,
  description: `Deep dives into the biggest things ${person.name} has built`,
};

// Repurposed from the photo gallery into a full body-of-work index.
const gallery: Gallery = {
  path: "/gallery",
  label: "Projects",
  title: `Projects – ${person.name}`,
  description: `The full body of work, three years of building, selling, and shipping.`,
  images: [],
};

// The complete project index rendered on the Projects page (no images).
export type ProjectEntry = {
  title: string;
  timeframe: string;
  description: string;
  tag: string;
  link?: string;
};

const projects: ProjectEntry[] = [
  {
    title: "Moonshine Honey Project",
    timeframe: "2025 – Present",
    description:
      "Run B2B sales and operations for a craft-honey brand: 168 customers billed, ~10.2 tonnes moved, logistics cost halved, FSSAI licence and D2C rebuild owned end-to-end.",
    tag: "Sales & Operations",
    link: "/work/moonshine-honey-project",
  },
  {
    title: "The Impact Engine",
    timeframe: "2025",
    description:
      "First business-development hire. Built the entire outbound sales playbook from scratch, ICPs, tooling, cold email, and a tracker future hires still use.",
    tag: "Business Development",
    link: "/work/the-impact-engine",
  },
  {
    title: "YelloSKYE",
    timeframe: "2024 – 2025",
    description:
      "Content strategy and business development for a drone-tech startup, social SOPs, influencer engagement, and the hiring JD for the role that replaced me.",
    tag: "BD & Content",
    link: "/work/yelloskye",
  },
  {
    title: "Karo 4",
    timeframe: "2024",
    description:
      "Led logistics and sponsorship for an immersive city-wide event, 100 attendees, 20 cars, workshops across Pune. Raised ₹1.7L from six sponsors.",
    tag: "Events",
    link: "/work/karo-4",
  },
  {
    title: "Stahl, Experiential Retail & Gifting",
    timeframe: "2024 – 2025",
    description:
      "Designed a functional experiential retail concept for a premium cookware brand, then built a B2B corporate-gifting playbook (ICP, value prop, HR channel).",
    tag: "Retail & B2B",
  },
  {
    title: "Momentum",
    timeframe: "2024",
    description:
      "Designed a digital productivity product in 17 days, from research to business plan to a co-working GTM pitch.",
    tag: "Product",
  },
  {
    title: "Kickstart → Fruitbox",
    timeframe: "2023",
    description:
      "Turned ₹10,000 into ₹40,000 in three weeks, nimbu paani and brownies, iterated into a fruit-box business through direct selling.",
    tag: "Sales",
  },
  {
    title: "Murder Mystery Marketing",
    timeframe: "2023 – 2024",
    description:
      "Ran a WhatsApp-first marketing funnel for a ticketed event, landing pages, Brevo + IFTTT automation, and a full TOFU–BOFU sales flow.",
    tag: "Growth & Automation",
  },
  {
    title: "MaraasZ, Digital Art Gallery",
    timeframe: "2023",
    description:
      "Built a website and Instagram community for a collaborative art project and drove real engagement to it.",
    tag: "Community",
  },
  {
    title: "History Literature Festival",
    timeframe: "2024",
    description:
      "Ran the outreach campaign across schools, colleges, and local influencers for a three-day festival at the Gokhale Institute.",
    tag: "Outreach",
  },
  {
    title: "3D Product Development",
    timeframe: "2024",
    description:
      "Designed a modular desk organizer end-to-end, customer profile, value proposition, and a business model built around selling, not just designing.",
    tag: "Product",
  },
  {
    title: "Saree Collection Drive",
    timeframe: "2023",
    description:
      "Collected 40+ unused sarees in under two days for a Rotary / Inner Wheel initiative through direct outreach.",
    tag: "Outreach",
  },
  {
    title: "Barter Trade Experiment",
    timeframe: "2023",
    description:
      "A negotiation and value-exchange challenge, trading up from a small item through a chain of deals.",
    tag: "Negotiation",
  },
  {
    title: "Blaze Hackathon (FLAME)",
    timeframe: "2024",
    description:
      "1st Runner-Up in a two-day product-development and go-to-market strategy competition.",
    tag: "Competition",
  },
];

// Folder-style cards for the landing page — each groups a slice of the work.
export type FolderEntry = {
  label: string;
  count: string;
  blurb: string;
  items: string[];
  href: string;
};

const folders: FolderEntry[] = [
  {
    label: "Sales & Operations",
    count: "Ongoing",
    blurb: "Running B2B sales and operations for a craft-honey brand, from first sale to systems.",
    items: ["Moonshine Honey Project", "Kickstart, Fruitbox", "Unit economics & logistics"],
    href: "/work/moonshine-honey-project",
  },
  {
    label: "Business Development",
    count: "2 roles",
    blurb: "Built outbound sales from zero as a first BD hire, plus content and growth for startups.",
    items: ["The Impact Engine", "YelloSKYE", "Stahl gifting playbook"],
    href: "/work/the-impact-engine",
  },
  {
    label: "Events & Community",
    count: "3 projects",
    blurb: "Immersive events, outreach campaigns, and communities built from scratch.",
    items: ["Karo 4", "History Literature Festival", "MaraasZ"],
    href: "/work/karo-4",
  },
  {
    label: "Writing",
    count: "3 essays",
    blurb: "Essays on ambition, stillness, and what remains, published on Medium and beyond.",
    items: ["The Weight of a Soul", "A Strange Stillness", "Clarity in the Chaos of Ambition"],
    href: "/blog",
  },
];

export { person, social, newsletter, home, about, blog, work, gallery, projects, folders };
