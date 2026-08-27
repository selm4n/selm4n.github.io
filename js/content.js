/**
 * content.js — profile, about, and project copy lives here.
 *
 * To add a project, append one object to the `projects` array below — no
 * HTML, no other JS files need to change. Listings are sorted by `date`
 * (newest first) automatically.
 *
 * Notes are NOT here — they live as individual Markdown files in notes/,
 * indexed by notes/index.json. To add a note, drop a .md file in notes/ and
 * add one entry to index.json. See README.md → "Adding a note".
 */

const content = {
  // ─────────────────────────────────────────────────────────────────
  // profile — used by whoami, neofetch, contact, and the boot sequence
  // ─────────────────────────────────────────────────────────────────
  profile: {
    name: "Selman",
    handle: "selm4n",
    tagline: "Toronto-based builder — co-founder @ Beaver Byte.",
    email: "selman@beaverbyte.ca",
    github: "https://github.com/selm4n",
    twitter: "https://x.com/selmantxt",
    instagram: "https://www.instagram.com/selmanbytes/", // leave "" to hide this line in `contact`
    // Used to compute a live "days alive" count (neofetch, whoami). Any parseable date string.
    birthDate: "1992-07-15",
  },

  // ─────────────────────────────────────────────────────────────────
  // about — multi-paragraph prose, printed by `about` / `cat about`
  // Separate paragraphs with a blank line (\n\n).
  // ─────────────────────────────────────────────────────────────────
  about: `I've been on this planet for {{DAYS_ALIVE}} days now — the terminal keeps a running count, live, updated every time you load this page.

My first machine was a Celeron 400 desktop with an 8MB graphics card, and I put it through everything. I finished Doom 2 more times than I can count before I was twelve. Around eleven I built my first blog — I'm fairly sure it was Macromedia Dreamweaver, back when "building a website" meant dragging tables around until they behaved. One of my stranger childhood rituals was popping the ball out of the mouse and cleaning it until it rolled like new. I'll also quietly claim to have been one of the finest FIFA 98 players who insisted on using a mouse.

That same summer, at eleven, I started working at a computer shop — running errands and fetch-and-carry at first, then refilling toner cartridges for printers. With the money I earned I bought 128MB of RAM and dropped it into my 32MB machine, proudly bringing it up to a mighty 160MB.

Then life pulled me elsewhere for a while. I came back to tech properly in 2018, and I've been making up for lost time ever since — in this field even six months away is a lot of ground to lose, so I keep my head down and keep working. Lately I do a lot of my building alongside AI — it's quietly become one of my closest collaborators — but the instincts underneath are still the ones I picked up by hand.

Away from the keyboard I play chess and photograph birds. In 2023 my partner Ömer and I founded Beaver Byte. These days I'm based in Toronto, by way of Turkey — still building things, still cleaning the occasional mouse.`,

  // ─────────────────────────────────────────────────────────────────
  // projects — shown by `projects` / `ls ~/projects`, opened with `cat <slug>`
  // No repos are public, so no project carries a `repo` field — `cat` never
  // shows a repo link. `live` is a URL string, or "" if not live yet (in
  // which case `status` is shown instead — see buildProjectDetailNode in
  // commands.js).
  // ─────────────────────────────────────────────────────────────────
  projects: [
    {
      slug: "bmessage",
      title: "bmessage",
      date: "2026-02-01",
      oneLiner: "Zero-knowledge, end-to-end encrypted messaging — and our first published mobile app.",
      description:
        "bmessage is our privacy-first messaging app, built on zero-knowledge principles: messages are encrypted on the device and can only be read by the people in the conversation. No plaintext ever reaches the server. It's also the first mobile app we shipped as Beaver Byte.",
      stack: ["TypeScript", "Swift (iOS)", "Java (Android)", "CSS"],
      live: "https://bmessage.ca",
    },
    {
      slug: "bledger",
      title: "bledger",
      date: "2026-01-15",
      oneLiner: "A practical financial tool for Canadians — see how giving changes your tax return.",
      description:
        "bledger is a practical financial tool aimed at Canadians, built around the question of how charitable donations affect your tax return. The idea is to make the impact of giving on your taxes clear and easy to reason about, instead of guesswork.",
      stack: ["TypeScript"],
      live: "https://bledger.ca",
    },
    {
      slug: "prepdock",
      title: "PrepDock",
      date: "2026-05-01",
      oneLiner: "A marketplace connecting Amazon sellers with third-party prep centers. (going live very soon)",
      description:
        "PrepDock is a marketplace connecting Amazon sellers with prep centers — the companies that receive, inspect, label, and prep inventory before it enters Amazon's FBA network. Sellers browse and search prep centers, request quotes, hire, get invoiced, and leave reviews, all through one lifecycle. It's built as the first module of a longer-term \"operating system for Amazon sellers.\" Going live very soon.",
      stack: [
        "TypeScript (strict)",
        "Next.js 15 (App Router, Server Actions)",
        "Turborepo + pnpm workspaces",
        "PostgreSQL via Prisma",
        "NextAuth v5 (JWT, Credentials + Google OAuth)",
        "Tailwind + shadcn/ui",
        "Zod",
        "BullMQ + Redis (queues)",
        "Resend (email)",
        "UploadThing (file storage)",
        "Docker",
      ],
      live: "",
      status: "Launching soon — no public link yet",
    },
    {
      slug: "beavercard",
      title: "BeaverCard",
      date: "2026-04-15",
      oneLiner: "An NFC digital business card — stop reprinting thousands of paper cards.",
      description:
        "BeaverCard is our eco-friendly take on the business card. Instead of printing thousands of paper cards — and reprinting them all over again for one small change — a business shares one NFC card: tap it to a phone and the contact details and profile appear instantly on screen. Update your info once, and every tap shows the new version.",
      stack: [
        "Next.js (App Router) + TypeScript (strict)",
        "Tailwind CSS v4",
        "Drizzle ORM + PostgreSQL",
        "Stripe (Checkout Sessions + webhooks)",
        "qrcode.react (QR generation)",
        "lucide-react + react-icons",
        "pnpm",
      ],
      live: "",
      status: "In active development",
    },
    {
      slug: "beaver-screen-tv",
      title: "beaver-screen-tv",
      date: "2026-03-15",
      oneLiner: "A digital-signage / waiting-room app that turns any TV into a business screen.",
      description:
        "Beaver Screen TV turns any television into a business screen — digital signage and waiting-room displays for small businesses. It currently targets Android TV and Roku, with Fire TV and Apple TV planned next.",
      stack: ["TypeScript", "Kotlin (Android TV)", "BrightScript (Roku)", "JavaScript", "CSS"],
      live: "",
      status: "In active development — Android TV & Roku first, Fire TV & Apple TV next",
    },
    {
      slug: "selman-screen",
      title: "selman-screen",
      date: "2026-02-20",
      oneLiner: "A self-hosted office dashboard running on a Raspberry Pi, driving our office monitor.",
      description:
        "selman-screen is the dashboard we run on a Raspberry Pi to drive the office monitor — an always-on screen showing the things we want in view during the day. It's a small self-hosted setup wired to a Pi and left running in the corner of the office.",
      stack: ["TypeScript", "CSS", "Shell", "Docker"],
      live: "",
      status: "Running in-house on a Raspberry Pi",
    },
    {
      slug: "ex-libris",
      title: "Ex Libris",
      date: "2026-06-01",
      oneLiner: "A personal library tracker for your books — web and mobile. (work in progress)",
      description:
        "Ex Libris is a personal library tracking app — a place to catalogue and keep track of your books. We plan to offer it both as a web app and a mobile app. Currently in development.",
      stack: ["[to be finalized]"],
      live: "",
      status: "In development — web & mobile planned",
    },
  ],

  // Notes are NOT listed here anymore — each note is its own Markdown file
  // in notes/, indexed by notes/index.json. See js/commands.js (loadNotesIndex,
  // the `notes` and `cat` commands) for how they're fetched and rendered.
};
