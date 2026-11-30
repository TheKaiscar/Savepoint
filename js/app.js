/**
 * SAVEPOINT — Main Application Router & Editorial Views
 */

import { store } from './store.js';
import { renderMarkdown, escapeHtml } from './markdown.js';
import { renderStudioView } from './studio.js';

const appEl = document.getElementById('app');
const readingProgressEl = document.getElementById('reading-progress');
const bookmarkCountEl = document.getElementById('bookmark-count');
const searchModalEl = document.getElementById('search-modal');
const searchInputEl = document.getElementById('search-input');
const searchResultsEl = document.getElementById('search-results');
const toastEl = document.getElementById('toast');

let state = {
  activeCategory: 'All',
  sortBy: 'latest',
};

let toastTimer = null;
function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('visible'), 3200);
}

function navigate(hash) {
  window.location.hash = hash;
}

function formatDate(dateStr) {
  try {
    const d = new Date(`${dateStr}T12:00:00`);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return dateStr;
  }
}

function scoreBadge(score) {
  if (score === null || score === undefined) return '';
  const cls = score >= 8.5 ? 'score-pill' : 'score-pill score-pill--good';
  return `<span class="${cls}">${Number(score).toFixed(1)}</span>`;
}

function initials(name = 'SP') {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

function updateBookmarkBadge() {
  const count = store.getBookmarks().length;
  bookmarkCountEl.textContent = count;
  bookmarkCountEl.hidden = count === 0;
}

function syncNavActive(key) {
  document.querySelectorAll('.nav-link').forEach((link) => {
    link.classList.toggle('active', link.dataset.nav === key);
  });
}

/* ==========================================================================
   Theme Management
   ========================================================================== */
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const moon = document.getElementById('theme-icon-moon');
  const sun = document.getElementById('theme-icon-sun');
  if (moon && sun) {
    moon.hidden = theme === 'dark';
    sun.hidden = theme !== 'dark';
  }
  store.setTheme(theme);
}

/* ==========================================================================
   Post Card Component
   ========================================================================== */
function renderPostCard(post) {
  const saved = store.isBookmarked(post.slug);
  return `
    <article class="post-card">
      <a href="#/post/${post.slug}" class="card-media">
        <img src="${escapeHtml(post.cover)}" alt="${escapeHtml(post.title)}" loading="lazy" />
        <div class="media-overlay-badges">
          <span class="cat-pill">${escapeHtml(post.category)}</span>
          ${scoreBadge(post.score)}
        </div>
      </a>
      <div class="card-body">
        <a href="#/post/${post.slug}">
          <h3 class="card-title">${escapeHtml(post.title)}</h3>
        </a>
        <p class="card-excerpt">${escapeHtml(post.summary)}</p>
        <div class="card-footer">
          <span><strong>${escapeHtml(post.author)}</strong> &middot; ${formatDate(post.date)} &middot; ${escapeHtml(post.readingTime)}</span>
          <button type="button" class="bookmark-mini ${saved ? 'saved' : ''}" data-bookmark="${post.slug}" aria-label="Save article" title="${saved ? 'Remove bookmark' : 'Save for later'}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="${saved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
              <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>
            </svg>
          </button>
        </div>
      </div>
    </article>
  `;
}

/* ==========================================================================
   Home & Category Feed View
   ========================================================================== */
function renderHomeView(forcedCategory = null) {
  const allPosts = store.getAllPosts();
  if (forcedCategory) {
    state.activeCategory = forcedCategory;
  }

  const isHomeFull = !forcedCategory;
  syncNavActive(forcedCategory || 'home');

  const leadPost = allPosts.find((p) => p.featured) || allPosts[0];
  const secondaryPosts = allPosts.filter((p) => p.slug !== leadPost?.slug).slice(0, 2);

  // Filter & sort feed
  let feedPosts =
    state.activeCategory === 'All'
      ? [...allPosts]
      : allPosts.filter((p) => p.category.toLowerCase() === state.activeCategory.toLowerCase());

  if (state.sortBy === 'rated') {
    feedPosts.sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  } else if (state.sortBy === 'quick') {
    feedPosts.sort((a, b) => a.wordCount - b.wordCount);
  } else {
    feedPosts.sort((a, b) => new Date(b.date) - new Date(a.date));
  }

  const categories = ['All', 'Reviews', 'Essays', 'Indie Picks', 'Hardware'];

  const heroMarkup =
    isHomeFull && leadPost
      ? `
      <div class="editorial-strip">
        <div class="container editorial-strip-inner">
          <div class="strip-status">
            <span class="live-dot"></span>
            <span>Issue No. 42 &middot; ${allPosts.length} Dispatches Published</span>
          </div>
          <div class="strip-tagline">Honest reviews, deep-dive essays, and indie discoveries — written for players who care about the craft.</div>
        </div>
      </div>

      <section class="hero-section">
        <div class="container hero-grid">
          <article class="hero-lead">
            <a href="#/post/${leadPost.slug}" class="hero-media">
              <img src="${escapeHtml(leadPost.cover)}" alt="${escapeHtml(leadPost.title)}" />
              <div class="media-overlay-badges">
                <span class="cat-pill">${escapeHtml(leadPost.category)}</span>
                ${scoreBadge(leadPost.score)}
              </div>
            </a>
            <div class="hero-body">
              <span class="hero-kicker">Featured Cover Story</span>
              <a href="#/post/${leadPost.slug}">
                <h1 class="hero-title">${escapeHtml(leadPost.title)}</h1>
              </a>
              <p class="hero-excerpt">${escapeHtml(leadPost.summary)}</p>
              <div class="meta-row">
                <span class="meta-author">${escapeHtml(leadPost.author)}</span>
                <span class="meta-dot">&bull;</span>
                <span>${formatDate(leadPost.date)}</span>
                <span class="meta-dot">&bull;</span>
                <span>${escapeHtml(leadPost.readingTime)}</span>
              </div>
            </div>
          </article>

          <aside class="hero-stack">
            <div class="stack-header">
              <h2>Top Dispatches</h2>
              <span class="stack-count">EDITOR'S SELECTION</span>
            </div>
            ${secondaryPosts
              .map(
                (p) => `
              <article class="spotlight-card">
                <a href="#/post/${p.slug}" class="spotlight-thumb">
                  <img src="${escapeHtml(p.cover)}" alt="${escapeHtml(p.title)}" />
                </a>
                <div class="spotlight-body">
                  <div class="spotlight-top">
                    <span class="cat-pill cat-pill--inline">${escapeHtml(p.category)}</span>
                    ${scoreBadge(p.score)}
                  </div>
                  <a href="#/post/${p.slug}">
                    <h3 class="spotlight-title">${escapeHtml(p.title)}</h3>
                  </a>
                  <p class="spotlight-excerpt">${escapeHtml(p.summary)}</p>
                  <div class="meta-row" style="padding-top:4px; font-size:0.76rem;">
                    <span>${escapeHtml(p.author)}</span>
                    <span class="meta-dot">&bull;</span>
                    <span>${escapeHtml(p.readingTime)}</span>
                  </div>
                </div>
              </article>`
              )
              .join('')}
          </aside>
        </div>
      </section>

      <section class="promo-section" id="weekly-save">
        <div class="container">
          <div class="promo-banner">
            <div class="promo-mosaic">
              <img src="https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1030300/26950369fe4b03c2268620eb9815c8a246aa0b06/ss_26950369fe4b03c2268620eb9815c8a246aa0b06.1920x1080.jpg" alt="Hollow Knight: Silksong screenshot" />
              <img src="https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1184480/ss_e0154ed695820352b129e1a3bd12e73e5bdd9340.1920x1080.jpg" alt="Inertial Drift arcade racing screenshot" />
              <img src="https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/413150/ss_b887651a93b0525739049eb4194f633de2df75be.1920x1080.jpg" alt="Stardew Valley farm screenshot" />
              <img src="https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/590380/ss_6113590509c195f98fa64cd738df534762e0c358.1920x1080.jpg" alt="Into the Breach tactical grid screenshot" />
              <div class="promo-mosaic-overlay">
                <div class="promo-stamp">
                  <span class="promo-stamp-top">FREE DIGITAL EDITION</span>
                  <span class="promo-stamp-main">TOP 25 GAMES</span>
                  <span class="promo-stamp-sub">BACKLOG GUIDE 2026</span>
                </div>
              </div>
            </div>

            <div class="promo-copy">
              <p class="promo-script">get it free</p>
              <h2 class="promo-heading">Savepoint Weekly Digest &amp; Guide</h2>
              <p class="promo-desc">
                Our hand-picked guide to the 25 most essential games to play this year — plus every Friday's spoiler-free review roundup and indie gems sent right to your inbox.
              </p>
              <form class="newsletter-form" data-newsletter-form="hero">
                <input type="text" name="name" class="newsletter-input" placeholder="First Name" aria-label="First Name" required />
                <input type="email" name="email" class="newsletter-input" placeholder="Email Address" aria-label="Email Address" required />
                <button type="submit" class="newsletter-btn">GO</button>
              </form>
              <p class="newsletter-note">Join 14,000+ thoughtful players. Unsubscribe with one click anytime.</p>
            </div>
          </div>
        </div>
      </section>
      `
      : `
      <section class="container" style="padding: 36px 24px 12px;">
        <span class="hero-kicker">Section Archive</span>
        <h1 class="hero-title" style="margin-top:6px;">${escapeHtml(forcedCategory)}</h1>
      </section>
      `;

  appEl.innerHTML = `
    ${heroMarkup}
    <section class="feed-section">
      <div class="container">
        <div class="section-bar">
          <div class="filter-tabs" role="tablist" aria-label="Filter articles by category">
            ${categories
              .map(
                (cat) => `
              <button type="button" class="filter-tab ${state.activeCategory === cat ? 'active' : ''}" data-filter="${cat}">
                ${cat}
              </button>`
              )
              .join('')}
          </div>

          <label class="sort-control">
            <span>Sort:</span>
            <select id="sort-select" class="sort-select">
              <option value="latest" ${state.sortBy === 'latest' ? 'selected' : ''}>Latest First</option>
              <option value="rated" ${state.sortBy === 'rated' ? 'selected' : ''}>Highest Rated</option>
              <option value="quick" ${state.sortBy === 'quick' ? 'selected' : ''}>Quickest Read</option>
            </select>
          </label>
        </div>

        ${
          feedPosts.length
            ? `<div class="post-grid">${feedPosts.map(renderPostCard).join('')}</div>`
            : `<div class="empty-state">
                <h3>No posts in ${escapeHtml(state.activeCategory)} yet</h3>
                <p>Check back soon for new dispatches in this section.</p>
                <a href="#/" class="btn-primary">Browse All Posts</a>
              </div>`
        }
      </div>
    </section>
  `;

  // Bind filter tabs
  appEl.querySelectorAll('.filter-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeCategory = btn.dataset.filter;
      if (forcedCategory) {
        navigate(state.activeCategory === 'All' ? '#/' : `#/category/${encodeURIComponent(state.activeCategory)}`);
      } else {
        renderHomeView(null);
      }
    });
  });

  // Bind sort select
  const sortSelect = appEl.querySelector('#sort-select');
  if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      renderHomeView(forcedCategory);
    });
  }

  bindBookmarkButtons(appEl);
  bindNewsletterForms(appEl);
}

/* ==========================================================================
   Full Article Reader View
   ========================================================================== */
function renderArticleView(slug) {
  const post = store.getPost(slug);
  if (!post) {
    appEl.innerHTML = `
      <div class="container" style="padding-top:64px;">
        <div class="empty-state">
          <h3>Article not found</h3>
          <p>This dispatch may have been moved or renamed.</p>
          <a href="#/" class="btn-primary">Back to Home</a>
        </div>
      </div>
    `;
    return;
  }

  syncNavActive(post.category);
  const { html, toc } = renderMarkdown(post.body);
  const likeState = store.getLikeState(post.slug);
  const isSaved = store.isBookmarked(post.slug);
  const comments = store.getComments(post.slug);
  const related = store
    .getAllPosts()
    .filter((p) => p.slug !== post.slug)
    .slice(0, 3);

  const verdictHtml =
    post.score !== null
      ? `
      <section class="verdict-card" aria-label="Review Score Card">
        <div class="verdict-top">
          <div>
            <div class="verdict-label">Savepoint Review Verdict</div>
            <h2 class="verdict-headline">${escapeHtml(post.title.split('—')[0].trim())}</h2>
          </div>
          <div class="verdict-score-box">
            <span class="verdict-score-num">${Number(post.score).toFixed(1)}</span>
            <span class="verdict-score-max">OUT OF 10</span>
          </div>
        </div>
        ${post.verdict ? `<p class="verdict-summary">${escapeHtml(post.verdict)}</p>` : ''}
        <div class="pros-cons-grid">
          <div>
            <div class="pc-heading">What Shines</div>
            <ul class="pros-list">${post.pros.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul>
          </div>
          <div>
            <div class="pc-heading">Held Back By</div>
            <ul class="cons-list">${post.cons.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}</ul>
          </div>
        </div>
      </section>
      `
      : '';

  appEl.innerHTML = `
    <article class="container article-page">
      <div class="article-header">
        <div class="article-breadcrumb">
          <a href="#/">Home</a>
          <span>/</span>
          <a href="#/category/${encodeURIComponent(post.category)}">${escapeHtml(post.category)}</a>
        </div>

        <div class="article-header-top">
          <span class="cat-pill cat-pill--inline">${escapeHtml(post.category)}</span>
          ${scoreBadge(post.score)}
          <span style="font-family:var(--font-mono); font-size:0.78rem; color:var(--ink-muted);">${escapeHtml(post.readingTime)}</span>
        </div>

        <h1 class="article-title">${escapeHtml(post.title)}</h1>
        <p class="article-subtitle">${escapeHtml(post.summary)}</p>

        <div class="article-byline-bar">
          <div class="author-block">
            <div class="author-avatar" aria-hidden="true">${initials(post.author)}</div>
            <div>
              <div class="author-name">${escapeHtml(post.author)}</div>
              <div class="author-meta">Published ${formatDate(post.date)} &middot; ${post.wordCount} words</div>
            </div>
          </div>

          <div class="article-action-bar">
            <button type="button" class="action-chip ${likeState.liked ? 'active' : ''}" id="like-btn">
              <span>&#9829;</span> <span id="like-count">${likeState.count}</span>
            </button>
            <button type="button" class="action-chip ${isSaved ? 'active' : ''}" id="save-btn">
              <span>${isSaved ? 'Saved' : 'Save'}</span>
            </button>
            <button type="button" class="action-chip" id="share-btn">Share</button>
          </div>
        </div>
      </div>

      <figure class="article-hero-figure">
        <img src="${escapeHtml(post.cover)}" alt="${escapeHtml(post.title)}" />
        <figcaption>Featured media &middot; Savepoint ${escapeHtml(post.category)}</figcaption>
      </figure>

      <div class="article-layout">
        <aside class="article-toc" aria-label="Table of contents">
          <h2 class="toc-heading">In This Article</h2>
          <ul class="toc-list">
            ${
              toc.length
                ? toc
                    .map(
                      (h) =>
                        `<li class="${h.level === 3 ? 'toc-sub' : ''}"><a href="#${h.id}" data-toc-id="${h.id}">${escapeHtml(h.text)}</a></li>`
                    )
                    .join('')
                : '<li><span style="font-size:0.82rem; color:var(--ink-muted);">Full dispatch</span></li>'
            }
          </ul>
        </aside>

        <div>
          <div class="prose">${html}</div>
          ${verdictHtml}

          ${
            post.tags.length
              ? `<div class="tag-row">${post.tags.map((t) => `<span class="tag-chip">#${escapeHtml(t)}</span>`).join('')}</div>`
              : ''
          }

          <section class="comments-section" id="comments">
            <h3>Reader Discussion (${comments.length})</h3>
            <form class="comment-form" id="comment-form">
              <input type="text" id="comment-author" class="form-input" placeholder="Your handle or name" required />
              <textarea id="comment-text" class="form-textarea" placeholder="Share your take on the game or this piece..." required></textarea>
              <div>
                <button type="submit" class="btn-primary">Post Comment</button>
              </div>
            </form>
            <div id="comments-list">
              ${
                comments.length
                  ? comments
                      .map(
                        (c) => `
                    <div class="comment-item">
                      <div class="comment-meta">
                        <strong>${escapeHtml(c.author)}</strong>
                        <span>${escapeHtml(c.date)}</span>
                      </div>
                      <div>${escapeHtml(c.text)}</div>
                    </div>`
                      )
                      .join('')
                  : '<p style="color:var(--ink-muted); font-size:0.9rem;">No comments yet. Start the discussion above!</p>'
              }
            </div>
          </section>
        </div>
      </div>

      <section style="margin-top:64px; padding-top:36px; border-top:1px solid var(--border-subtle);">
        <h2 style="font-family:var(--font-display); margin:0 0 24px;">Keep Reading</h2>
        <div class="post-grid">${related.map(renderPostCard).join('')}</div>
      </section>
    </article>
  `;

  // Smooth TOC anchor jumps without clobbering hash router
  appEl.querySelectorAll('[data-toc-id]').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const target = document.getElementById(link.dataset.tocId);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  // Like button
  appEl.querySelector('#like-btn').addEventListener('click', (e) => {
    const next = store.toggleLike(post.slug);
    e.currentTarget.classList.toggle('active', next.liked);
    appEl.querySelector('#like-count').textContent = next.count;
  });

  // Bookmark button
  appEl.querySelector('#save-btn').addEventListener('click', (e) => {
    const { saved } = store.toggleBookmark(post.slug);
    e.currentTarget.classList.toggle('active', saved);
    e.currentTarget.innerHTML = `<span>${saved ? 'Saved' : 'Save'}</span>`;
    updateBookmarkBadge();
    showToast(saved ? 'Saved to your reading list.' : 'Removed from reading list.');
  });

  // Share button
  appEl.querySelector('#share-btn').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Article link copied to clipboard!');
    } catch {
      showToast('Copy the URL from your browser bar to share.');
    }
  });

  // Comment submit
  appEl.querySelector('#comment-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const author = appEl.querySelector('#comment-author').value;
    const text = appEl.querySelector('#comment-text').value;
    if (!text.trim()) return;
    store.addComment(post.slug, author, text);
    showToast('Comment posted!');
    renderArticleView(post.slug);
  });

  bindBookmarkButtons(appEl);
}

/* ==========================================================================
   Bookmarks View
   ========================================================================== */
function renderBookmarksView() {
  syncNavActive('');
  const savedSlugs = store.getBookmarks();
  const savedPosts = store.getAllPosts().filter((p) => savedSlugs.includes(p.slug));

  appEl.innerHTML = `
    <section class="container" style="padding-top:40px;">
      <span class="hero-kicker">Personal Queue</span>
      <h1 class="hero-title" style="margin:6px 0 28px;">Saved Reading List (${savedPosts.length})</h1>
      ${
        savedPosts.length
          ? `<div class="post-grid">${savedPosts.map(renderPostCard).join('')}</div>`
          : `<div class="empty-state">
              <h3>Your reading list is empty</h3>
              <p>Click the bookmark icon on any review or essay to save it here for later.</p>
              <a href="#/" class="btn-primary">Browse Articles</a>
            </div>`
      }
    </section>
  `;
  bindBookmarkButtons(appEl, () => renderBookmarksView());
}

/* ==========================================================================
   About / Start Here View
   ========================================================================== */
function renderAboutView() {
  syncNavActive('about');
  appEl.innerHTML = `
    <section class="container">
      <div class="about-hero">
        <span class="cat-pill cat-pill--inline">Start Here</span>
        <h1>Thoughtful gaming journalism, minus the clickbait noise.</h1>
        <p>
          Savepoint is an independent gaming blog built around slow criticism, spoiler-conscious reviews,
          indie spotlights, and a Markdown-first publishing studio that makes writing a joy.
        </p>
      </div>

      <div class="about-grid">
        <div class="about-card">
          <h3>Independent &amp; Honest</h3>
          <p>Every review is played to completion (or deep into endgame systems) with zero sponsored scores and transparent pros and cons.</p>
        </div>
        <div class="about-card">
          <h3>Made for Busy Players</h3>
          <p>Clear reading times, structured Tables of Contents, and scannable Verdict Cards help you decide what deserves your weekend hours.</p>
        </div>
        <div class="about-card">
          <h3>Spoiler-Conscious Craft</h3>
          <p>We spotlight mechanics, atmosphere, and pacing without giving away late-game twists—so every essay and review respects your first playthrough.</p>
        </div>
      </div>

      <section id="review-scale" style="margin-top:20px;">
        <span class="hero-kicker">Editorial Rubric</span>
        <h2 style="font-family:var(--font-display); font-size:1.85rem; margin:6px 0 8px;">How Savepoint Scores Games</h2>
        <p style="color:var(--ink-secondary); max-width:680px; margin:0 0 20px;">
          Numbers are shorthand, never a replacement for the critique. Here is what each tier on our 10-point scale means:
        </p>
        <div class="rubric-grid">
          <div class="rubric-cell">
            <div class="rubric-num">9.5–10</div>
            <div class="rubric-label">Essential</div>
            <p class="rubric-desc">Genre-defining craft that will be studied and replayed for a decade.</p>
          </div>
          <div class="rubric-cell">
            <div class="rubric-num">8.5–9.4</div>
            <div class="rubric-label">Superb</div>
            <p class="rubric-desc">Memorable, deeply polished, and easy to recommend even outside its niche.</p>
          </div>
          <div class="rubric-cell">
            <div class="rubric-num">7.0–8.4</div>
            <div class="rubric-label">Great</div>
            <p class="rubric-desc">Strong ideas and rewarding loops with a few rough edges worth noting.</p>
          </div>
          <div class="rubric-cell">
            <div class="rubric-num">5.0–6.9</div>
            <div class="rubric-label">Mixed</div>
            <p class="rubric-desc">Flashes of brilliance held back by pacing, technical, or structural friction.</p>
          </div>
          <div class="rubric-cell">
            <div class="rubric-num">&lt; 5.0</div>
            <div class="rubric-label">Skip</div>
            <p class="rubric-desc">Fundamentally frustrating or incomplete; wait for major overhauls.</p>
          </div>
        </div>
      </section>
    </section>
  `;
}

/* ==========================================================================
   Shared Event Binders
   ========================================================================== */
function bindBookmarkButtons(root, onToggle = null) {
  root.querySelectorAll('[data-bookmark]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const slug = btn.dataset.bookmark;
      const { saved } = store.toggleBookmark(slug);
      btn.classList.toggle('saved', saved);
      const svg = btn.querySelector('svg');
      if (svg) svg.setAttribute('fill', saved ? 'currentColor' : 'none');
      updateBookmarkBadge();
      showToast(saved ? 'Saved to reading list.' : 'Removed from reading list.');
      if (onToggle) onToggle();
    });
  });
}

function bindNewsletterForms(root) {
  root.querySelectorAll('[data-newsletter-form]').forEach((form) => {
    if (form.dataset.bound) return;
    form.dataset.bound = '1';
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = form.querySelector('input[name="name"]')?.value || '';
      const email = form.querySelector('input[name="email"]')?.value || '';
      if (!email.includes('@')) {
        showToast('Please enter a valid email address.');
        return;
      }
      const { exists } = store.addSubscriber(name, email);
      form.reset();
      showToast(
        exists
          ? `You're already on the Weekly Save list, ${name || 'player'}!`
          : `Welcome to Savepoint, ${name || 'player'}! Check your inbox Friday.`
      );
    });
  });
}

/* ==========================================================================
   Instant Search Overlay
   ========================================================================== */
function openSearch() {
  searchModalEl.hidden = false;
  searchInputEl.value = '';
  renderSearchResults('');
  setTimeout(() => searchInputEl.focus(), 20);
}

function closeSearch() {
  searchModalEl.hidden = true;
}

function renderSearchResults(query) {
  const q = query.trim().toLowerCase();
  const posts = store.getAllPosts();
  const matches = q
    ? posts.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.summary.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.author.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
      )
    : posts.slice(0, 5);

  if (!matches.length) {
    searchResultsEl.innerHTML = `<p style="padding:18px; text-align:center; color:var(--ink-muted);">No articles matched "${escapeHtml(query)}".</p>`;
    return;
  }

  searchResultsEl.innerHTML = matches
    .map(
      (p) => `
      <a href="#/post/${p.slug}" class="search-result-item">
        <img src="${escapeHtml(p.cover)}" alt="" class="search-result-thumb" />
        <div>
          <div class="search-result-title">${escapeHtml(p.title)}</div>
          <div class="search-result-meta">${escapeHtml(p.category)} &middot; ${escapeHtml(p.author)} &middot; ${escapeHtml(p.readingTime)}</div>
        </div>
      </a>`
    )
    .join('');

  searchResultsEl.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeSearch));
}

/* ==========================================================================
   Router & Bootstrap
   ========================================================================== */
function route() {
  const hash = window.location.hash || '#/';
  const clean = hash.replace(/^#/, '');
  document.getElementById('main-nav')?.classList.remove('open');
  readingProgressEl.style.width = '0%';
  window.scrollTo({ top: 0, behavior: 'instant' });

  if (clean === '/' || clean === '') {
    state.activeCategory = 'All';
    renderHomeView(null);
  } else if (clean.startsWith('/category/')) {
    const cat = decodeURIComponent(clean.slice('/category/'.length));
    renderHomeView(cat);
  } else if (clean.startsWith('/post/')) {
    const slug = decodeURIComponent(clean.slice('/post/'.length));
    renderArticleView(slug);
  } else if (clean === '/write') {
    syncNavActive('');
    renderStudioView(appEl, null, { showToast, navigate });
  } else if (clean.startsWith('/write/')) {
    syncNavActive('');
    const slug = decodeURIComponent(clean.slice('/write/'.length));
    renderStudioView(appEl, slug, { showToast, navigate });
  } else if (clean === '/bookmarks') {
    renderBookmarksView();
  } else if (clean.startsWith('/about')) {
    renderAboutView();
  } else {
    renderHomeView(null);
  }
}

async function bootstrap() {
  applyTheme(store.getTheme());
  await store.init();
  updateBookmarkBadge();
  bindNewsletterForms(document);

  // Global header controls
  document.getElementById('theme-toggle-btn').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
  });

  document.getElementById('open-search-btn').addEventListener('click', openSearch);
  searchModalEl.addEventListener('click', (e) => {
    if (e.target === searchModalEl) closeSearch();
  });
  searchInputEl.addEventListener('input', (e) => renderSearchResults(e.target.value));

  document.getElementById('mobile-menu-btn').addEventListener('click', () => {
    document.getElementById('main-nav').classList.toggle('open');
  });

  // Keyboard shortcuts for search (Cmd+K / Ctrl+K / Escape)
  window.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (searchModalEl.hidden) openSearch();
      else closeSearch();
    } else if (e.key === 'Escape' && !searchModalEl.hidden) {
      closeSearch();
    }
  });

  // Reading progress indicator on article pages
  window.addEventListener(
    'scroll',
    () => {
      if (!window.location.hash.startsWith('#/post/')) {
        readingProgressEl.style.width = '0%';
        return;
      }
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - doc.clientHeight;
      const pct = scrollable > 0 ? Math.min(100, (window.scrollY / scrollable) * 100) : 0;
      readingProgressEl.style.width = `${pct}%`;
    },
    { passive: true }
  );

  window.addEventListener('hashchange', route);
  route();
}

bootstrap();
