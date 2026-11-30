# SAVEPOINT. — Independent Gaming Blog & Markdown Publishing Studio

**SAVEPOINT.** is a fast, editorial-grade gaming blog built for both readers and writers. It combines magazine-inspired typography, scored review verdict cards, instant search, dark/light themes, and a built-in split-pane **Write Studio** so publishing a new review, essay, or hardware guide takes seconds—with zero Node/npm build complexity.

![Site Design Background Slide](slides/site-design-background.png)

---

## Key Features

- **Editorial Magazine Layout:** Asymmetric hero spread (*Featured Cover Story* + *Top Dispatches*), high-contrast *Weekly Digest & Backlog Guide* signup banner, filterable 3-column article grid, and a structured multi-column footer site map.
- **Built-in Write Studio (`#/write`):**
  - Split-pane **Markdown editor + live editorial preview** (`Split`, `Write`, and `Preview` modes).
  - One-click formatting toolbar (`H2`, `H3`, **Bold**, *Italic*, Pull Quotes, Editorial Callouts, Bullet Lists, Comparison Tables, Links, Dividers) plus keyboard shortcuts (`Cmd+B`, `Cmd+I`).
  - Optional **Review Score Card Builder** (0–10 rating, verdict summary, pros/cons).
  - Cover image preset gallery, external URL input, or local image upload.
  - Automatic draft autosave, one-click **Download `.md`**, and direct disk publishing (`posts/<slug>.md`) when running `server.py`.
- **Long-Form Reader Experience:**
  - Live top reading-progress bar, drop-cap opening paragraph, auto-generated sticky **Table of Contents**, responsive tables, and **Review Verdict Cards**.
  - Interactive **Like**, **Bookmark / Save to Reading List**, **Share Link**, **Edit Post**, and **Reader Comments**.
- **Healthy Navigation & Discovery:**
  - Sticky top navigation bar (`HOME`, `REVIEWS`, `ESSAYS`, `INDIE PICKS`, `HARDWARE`, `START HERE`), instant `Cmd+K` / `Ctrl+K` search modal, category filter pills, sort controls (`Latest`, `Highest Rated`, `Quickest Read`), and Light / Dark OLED theme toggle.
- **Presentation Slide Included:**
  - Ready-to-present **Site Design Background** slide in both editable PowerPoint format ([slides/site-design-background.pptx](slides/site-design-background.pptx)) and high-resolution PNG ([slides/site-design-background.png](slides/site-design-background.png)).

---

## Libraries, Tools & Media Used

### Website Runtime (Zero External Build Dependencies)
| Category | Tool / Library | Purpose |
| --- | --- | --- |
| **Core Web Platform** | HTML5, CSS3 (Custom Properties, Grid, Flexbox, `color-mix`), Vanilla JavaScript (ES Modules) | Fast, dependency-free SPA architecture with hash routing (`js/app.js`) and modular styles (`styles/*.css`). |
| **Markdown & Frontmatter** | Custom zero-dependency parser (`js/markdown.js`) | Parses YAML frontmatter, renders sanitized HTML (headings with auto-TOC anchors, tables, fenced code blocks, pull quotes, editorial `[!TIP]`/`[!NOTE]` callouts), and serializes posts back to `.md`. |
| **Client Persistence** | Web Storage API (`localStorage`) (`js/store.js`) | Stores reading-list bookmarks, likes, comments, newsletter signups, theme preference, Write Studio drafts, and browser-published posts on static hosts. |
| **Local Dev & CMS Server** | Python 3 Standard Library (`http.server`, `json`, `pathlib`, `base64`) (`server.py`, `build_index.py`) | Serves the site locally with zero pip packages required and provides `/api/posts` & `/api/upload` endpoints so the Write Studio writes `.md` files directly to `posts/` and regenerates `posts/index.json`. |
| **Typography** | [Google Fonts](https://fonts.google.com/) — *Space Grotesk*, *Inter*, *Newsreader*, *JetBrains Mono* | Display headlines, crisp UI controls, long-form serif reading prose, and monospaced metadata/scores/Markdown editing. |
| **Photography & Game Media** | Steam Store CDN (official 1920×1080 press screenshots for *Hollow Knight: Silksong*, *Stardew Valley*, *Inertial Drift*, *Tunic*, and *Into the Breach*) & Wikimedia Commons (Nintendo Switch / Switch OLED / Steam Deck hardware photo) | Real, high-resolution online gaming screenshots and hardware photography—no AI-generated images. |

### Slide Generation & Verification Tooling
| Tool / Library | Purpose |
| --- | --- |
| **Google Chrome (Headless)** | Verified the rendered UI and captured high-DPI screenshots of the live navigation bar, featured digest banner, and footer site map, plus rendered `slides/site-design-background.png` at 1920×1080. |
| **python-pptx** | Programmatically generated the editable 16:9 PowerPoint presentation (`slides/site-design-background.pptx`). |
| **Pillow (PIL)** | Precisely cropped the high-DPI website sections embedded in the slide. |
| **Git** | Version control for the website, Markdown content, and presentation assets. |

---

## Quick Start

### 1. Run Locally (with Live Write Studio Disk Publishing)
Requires only **Python 3** (no `npm install` needed):

```bash
python3 server.py
```

Then open **http://127.0.0.1:4173** in your browser.

### 2. Static Hosting (GitHub Pages / Netlify / Cloudflare Pages)
Because the entire frontend is static HTML/CSS/JS reading `posts/index.json` and `posts/*.md`, you can deploy this repository directly to any static host. After adding `.md` files manually, run:

```bash
python3 build_index.py
```

---

## How to Write a New Post

### Option A: Use the Built-In Write Studio (URL-Only)
The Write Studio is intentionally hidden from public navigation so readers see a clean magazine layout. Authors can access it directly via URL:

1. Navigate to **`/#/write`** (or **`/write`** when running `server.py`) to create a new article, or **`/#/write/<slug>`** to edit an existing post.
2. Enter your headline, summary, category, author, and choose or paste a cover image URL.
3. Optional: check **Include Review Score Card** to add a 0–10 score, verdict, pros, and cons.
4. Write in Markdown on the left while previewing the finished article live on the right.
5. Click **Publish Post** (writes directly to `posts/<slug>.md` when running `server.py`, or saves in-browser + lets you **Download `.md`** on static hosts).

### Option B: Drop a Markdown File in `posts/`
Create a file like `posts/my-new-review.md`:

```markdown
---
title: "My New Game Review"
slug: "my-new-review"
date: "2026-11-29"
category: "Reviews"
author: "Your Name"
cover: "https://example.com/your-cover-image.jpg"
summary: "A concise hook explaining why this game matters."
featured: false
tags: ["indie", "pc"]
score: 9.2
verdict: "Short final takeaway."
pros:
  - "Crisp controls"
cons:
  - "Short campaign"
---

## First Impressions

Write your review here using standard **Markdown**.
```

Then run `python3 build_index.py` (or refresh if `server.py` is already running).

---

## Project Structure

```text
ThanhSite/
├── index.html                  # Main SPA entry point, header nav, footer site map, search modal
├── styles/
│   ├── tokens.css              # Design tokens, typography stacks, light & dark themes
│   ├── layout.css              # Header, hero spread, digest promo banner, article grid, footer
│   ├── article.css             # Long-form reader prose, sticky TOC, review verdict card, comments
│   └── studio.css              # Split-pane Markdown Write Studio UI
├── js/
│   ├── markdown.js             # Zero-dependency Markdown + YAML frontmatter parser & serializer
│   ├── store.js                # Content store (posts/index.json, localStorage, local server API)
│   ├── app.js                  # Hash router, views, filtering, sorting, search, theme toggle
│   └── studio.js               # Write Studio controller (toolbar, shortcuts, preview, publish)
├── posts/
│   ├── index.json              # Auto-generated manifest of all Markdown articles
│   └── *.md                    # 6 pre-loaded gaming reviews, essays, indie picks & guides
├── slides/
│   ├── site-design-background.pptx   # Editable 16:9 PowerPoint slide
│   └── site-design-background.png    # 1920×1080 rendered PNG preview
├── build_index.py              # Rebuilds posts/index.json from posts/*.md
├── server.py                   # Python 3 stdlib local server + Markdown publishing API
└── README.md                   # Project documentation
```
