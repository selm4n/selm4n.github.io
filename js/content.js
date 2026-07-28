/**
 * content.js — ALL editable site content lives here.
 *
 * Nothing outside this file should contain copy. To add a project or a note,
 * append one object to the relevant array below — no HTML, no other JS files
 * need to change. Listings are sorted by `date` (newest first) automatically.
 */

const content = {
  // ─────────────────────────────────────────────────────────────────
  // profile — used by whoami, neofetch, contact, and the boot sequence
  // ─────────────────────────────────────────────────────────────────
  profile: {
    name: "Selman",
    handle: "selm4n",
    tagline: "Toronto-based builder — co-founder @ Beaver Byte.",
    email: "selm4n@proton.me",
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
  about: `I was born in Turkey on July 15th, 1992 — which the terminal will happily convert into an exact, slightly alarming number of days if you run \`neofetch\`.

My first machine was a Celeron 400 desktop with an 8MB graphics card, and I put it through everything. I finished Doom 2 more times than I can count before I was twelve. Around eleven I built my first blog — I'm fairly sure it was Macromedia Dreamweaver, back when "building a website" meant dragging tables around until they behaved. One of my stranger childhood rituals was popping the ball out of the mouse and cleaning it until it rolled like new. I'll also quietly claim to have been one of the finest FIFA 98 players who insisted on using a mouse.

That same summer, at eleven, I started working at a computer shop — running errands and fetch-and-carry at first, then refilling toner cartridges for printers. With the money I earned I bought 128MB of RAM and dropped it into my 32MB machine, proudly bringing it up to a mighty 160MB.

Then life pulled me elsewhere for a while. I came back to tech properly in 2018, and I've been making up for lost time ever since — in this field even six months away is a lot of ground to lose, so I keep my head down and keep working. Lately I do a lot of my building alongside AI — it's quietly become one of my closest collaborators — but the instincts underneath are still the ones I picked up by hand.

Away from the keyboard I play chess and photograph birds. In 2023 my partner Ömer and I founded Beaver Byte. These days I'm based in Toronto, by way of Turkey — still building things, still cleaning the occasional mouse.`,

  // ─────────────────────────────────────────────────────────────────
  // projects — shown by `projects` / `ls ~/projects`, opened with `cat <slug>`
  // ─────────────────────────────────────────────────────────────────
  projects: [
    {
      slug: "bmessage",
      title: "bmessage.ca",
      date: "2026-01-01",
      oneLiner: "Zero-knowledge, end-to-end encrypted messaging — your words never reach the server in the clear.",
      description:
        "bmessage is a privacy-first messaging app built on zero-knowledge principles: messages are encrypted on your device and can only be read by the people in the conversation. No plaintext ever touches the server, no metadata harvesting, no \"just trust us\" — the math does the trusting.",
      stack: ["[confirm your stack]"],
      live: "https://www.bmessage.ca/",
      repo: "",
    },
    {
      slug: "folievera",
      title: "Folievera",
      date: "2026-05-01",
      oneLiner: "A personal library for people who actually finish their books. (work in progress)",
      description:
        "Folievera is a personal library manager I'm building to catalogue and track a home collection — what you own, what you've read, and what's still on the shelf waiting its turn. Still very much in progress.",
      stack: ["[confirm your stack]"],
      live: "",
      repo: "",
    },
    {
      slug: "prep-center-marketplace",
      title: "prep-center-marketplace",
      date: "2026-04-01",
      oneLiner: "A marketplace connecting online sellers with fulfillment prep centers. (work in progress)",
      description:
        "A marketplace I'm building for the prep-center space — connecting e-commerce sellers with the prep centers that receive, inspect, label, and ship their inventory. One place to find, compare, and book prep. Work in progress.",
      stack: ["[confirm your stack]"],
      live: "",
      repo: "",
    },
  ],

  // ─────────────────────────────────────────────────────────────────
  // notes — shown by `notes` / `ls ~/notes`, opened with `cat <slug>`
  // body supports \n\n for paragraph breaks, same as `about`.
  // ─────────────────────────────────────────────────────────────────
  notes: [
    {
      slug: "field-notes-on-it",
      title: "Field Notes on IT",
      date: "2026-01-01",
      body: `For a few years now I've kept a running set of notes on IT — written while learning, breaking things, fixing them again, and slowly working out how systems actually talk to each other.

They aren't tutorials. They're field notes: observations made in the middle of doing the work. Some go deep, some stay deliberately simple, and there's no "start here" — topics show up in the order real life threw them at me.

Networking, Linux, Docker, Kubernetes, the cloud, and the small practical workflows in between. Mostly it's the explanation I wish I'd had when none of it made sense yet.

The full collection lives on GitHub: https://github.com/selm4n/Field-Notes-on-IT`,
    },
  ],
};
