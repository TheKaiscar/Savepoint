/**
 * SAVEPOINT — Built-in Markdown Write Studio
 * Distraction-free split-pane Markdown writer with live editorial preview,
 * formatting toolbar, keyboard shortcuts, cover picker / image upload,
 * review score card builder, autosave, direct disk publishing, and .md export.
 */

import { renderMarkdown, serializeMarkdownPost, estimateReadingTime, slugify, escapeHtml } from './markdown.js';
import { store, COVER_PRESETS } from './store.js';

const STARTER_TEMPLATE = `## First Impressions

Every great game announces its identity within the first ten minutes. Start by setting the scene — what immediately grabbed your attention, and what mechanical promise does it make?

> "Great level design teaches without interrupting — every corridor is a quiet conversation with the player."

## What Works Brilliantly

- **Tactile feedback:** Movement, hit-stop, and audio cues feel intentional.
- **Pacing:** New mechanics arrive just as you master the previous loop.
- **Visual identity:** Clear silhouettes make split-second decisions effortless.

> [!TIP] Try typing Markdown on the left — your formatted article updates live on the right, including headings, pull quotes, callouts, and tables.

## Final Thoughts

Wrap up with who this game is for and why it stays with you after the credits roll.
`;

export function renderStudioView(container, existingSlug, { showToast, navigate }) {
  const existingPost = existingSlug ? store.getPost(existingSlug) : null;
  const savedDraft = !existingPost ? store.getDraft() : null;

  const initial = existingPost
    ? { ...existingPost, isReview: existingPost.score !== null }
    : savedDraft || {
        title: '',
        slug: '',
        category: 'Reviews',
        author: 'Thanh Nguyen',
        date: new Date().toISOString().slice(0, 10),
        cover: COVER_PRESETS[0].src,
        summary: '',
        tags: ['pc', 'indie'],
        isReview: false,
        score: '9.0',
        verdict: '',
        pros: ['Tight, responsive moment-to-moment controls', 'Memorable soundtrack and art direction'],
        cons: ['Late-game difficulty spike'],
        body: STARTER_TEMPLATE,
      };

  const persistenceLabel = store.serverWritable
    ? 'Connected to local server — publishes directly to posts/*.md'
    : 'Static mode — saves in browser & exports ready-to-commit .md';

  container.innerHTML = `
    <section class="container studio-page">
      <div class="studio-topbar">
        <div class="studio-heading-group">
          <h1>${existingPost ? 'Edit Article' : 'Write Studio'}</h1>
          <span class="studio-status-pill" id="studio-save-status">${escapeHtml(persistenceLabel)}</span>
        </div>
        <div class="studio-actions">
          <button type="button" class="btn-secondary" id="studio-download-btn">Download .md</button>
          <button type="button" class="btn-secondary" id="studio-reset-btn">New Blank</button>
          <button type="button" class="btn-primary" id="studio-publish-btn">
            ${existingPost ? 'Update Post' : 'Publish Post'}
          </button>
        </div>
      </div>

      <div class="studio-meta-panel">
        <div class="studio-field studio-field--span4">
          <label class="studio-label" for="st-title">Article Headline</label>
          <input id="st-title" class="studio-title-input" type="text" placeholder="Enter a compelling headline..." value="${escapeHtml(initial.title)}" />
        </div>

        <div class="studio-field studio-field--span2">
          <label class="studio-label" for="st-summary">Deck / Summary</label>
          <input id="st-summary" class="form-input" type="text" placeholder="A concise 1-2 sentence hook for readers..." value="${escapeHtml(initial.summary)}" />
        </div>

        <div class="studio-field">
          <label class="studio-label" for="st-category">Category</label>
          <select id="st-category" class="form-input">
            ${['Reviews', 'Essays', 'Indie Picks', 'Hardware']
              .map((cat) => `<option value="${cat}" ${initial.category === cat ? 'selected' : ''}>${cat}</option>`)
              .join('')}
          </select>
        </div>

        <div class="studio-field">
          <label class="studio-label" for="st-author">Author</label>
          <input id="st-author" class="form-input" type="text" value="${escapeHtml(initial.author)}" />
        </div>

        <div class="studio-field studio-field--span2">
          <label class="studio-label" for="st-cover">Cover Artwork (Preset, URL, or Upload)</label>
          <div style="display:flex; gap:8px;">
            <input id="st-cover" class="form-input" type="text" value="${escapeHtml(initial.cover)}" placeholder="assets/images/..." />
            <label class="btn-secondary" style="white-space:nowrap; cursor:pointer;">
              Upload
              <input id="st-cover-upload" type="file" accept="image/*" hidden />
            </label>
          </div>
          <div class="cover-picker-row" style="margin-top:8px;">
            ${COVER_PRESETS.map(
              (preset) => `
              <button type="button" class="cover-preset-btn ${initial.cover === preset.src ? 'selected' : ''}" data-preset="${preset.src}" title="${preset.label}">
                <img src="${preset.src}" alt="${preset.label}" />
              </button>`
            ).join('')}
          </div>
        </div>

        <div class="studio-field">
          <label class="studio-label" for="st-tags">Tags (comma separated)</label>
          <input id="st-tags" class="form-input" type="text" value="${escapeHtml((initial.tags || []).join(', '))}" placeholder="metroidvania, indie, steam-deck" />
        </div>

        <div class="studio-field" style="justify-content:center;">
          <label class="review-builder-toggle">
            <input id="st-is-review" type="checkbox" ${initial.isReview ? 'checked' : ''} />
            <span>Include Review Score Card</span>
          </label>
        </div>

        <div class="review-builder-fields" id="review-builder-fields" ${initial.isReview ? '' : 'hidden'}>
          <div class="studio-field">
            <label class="studio-label" for="st-score">Score (0–10)</label>
            <input id="st-score" class="form-input" type="number" min="0" max="10" step="0.1" value="${escapeHtml(initial.score ?? '9.0')}" />
          </div>
          <div class="studio-field">
            <label class="studio-label" for="st-verdict">Verdict One-Liner</label>
            <input id="st-verdict" class="form-input" type="text" value="${escapeHtml(initial.verdict || '')}" placeholder="An instant classic that redefines its genre." />
          </div>
          <div class="studio-field">
            <label class="studio-label" for="st-pros">Pros (one per line)</label>
            <textarea id="st-pros" class="form-input" rows="2">${escapeHtml((initial.pros || []).join('\n'))}</textarea>
          </div>
          <div class="studio-field">
            <label class="studio-label" for="st-cons">Cons (one per line)</label>
            <textarea id="st-cons" class="form-input" rows="2">${escapeHtml((initial.cons || []).join('\n'))}</textarea>
          </div>
        </div>
      </div>

      <div class="studio-workspace">
        <div class="studio-toolbar">
          <div class="toolbar-group" role="toolbar" aria-label="Markdown Formatting">
            <button type="button" class="tool-btn" data-insert="h2" title="Heading 2">H2</button>
            <button type="button" class="tool-btn" data-insert="h3" title="Heading 3">H3</button>
            <button type="button" class="tool-btn" data-insert="bold" title="Bold (Cmd+B)"><strong>B</strong></button>
            <button type="button" class="tool-btn" data-insert="italic" title="Italic (Cmd+I)"><em>I</em></button>
            <button type="button" class="tool-btn" data-insert="quote" title="Pull Quote">Quote</button>
            <button type="button" class="tool-btn" data-insert="callout" title="Editorial Callout">Callout</button>
            <button type="button" class="tool-btn" data-insert="list" title="Bullet List">List</button>
            <button type="button" class="tool-btn" data-insert="table" title="Specs / Comparison Table">Table</button>
            <button type="button" class="tool-btn" data-insert="link" title="Hyperlink">Link</button>
            <button type="button" class="tool-btn" data-insert="divider" title="Section Divider">HR</button>
          </div>

          <div class="mode-switch" role="group" aria-label="Editor View Mode">
            <button type="button" class="mode-btn active" data-mode="split">Split</button>
            <button type="button" class="mode-btn" data-mode="write">Write</button>
            <button type="button" class="mode-btn" data-mode="preview">Preview</button>
          </div>
        </div>

        <div class="studio-panes" id="studio-panes" data-mode="split">
          <div class="studio-editor-pane">
            <textarea id="st-body" class="markdown-textarea" spellcheck="true" placeholder="Write your gaming review, essay, or guide in clean Markdown...">${escapeHtml(initial.body)}</textarea>
            <div class="editor-statusbar">
              <span id="studio-metrics">0 words &middot; 1 min read</span>
              <span>Markdown supported &middot; Cmd+B bold &middot; Cmd+I italic</span>
            </div>
          </div>
          <div class="studio-preview-pane" id="studio-preview"></div>
        </div>
      </div>
    </section>
  `;

  // DOM References
  const el = {
    title: container.querySelector('#st-title'),
    summary: container.querySelector('#st-summary'),
    category: container.querySelector('#st-category'),
    author: container.querySelector('#st-author'),
    cover: container.querySelector('#st-cover'),
    coverUpload: container.querySelector('#st-cover-upload'),
    tags: container.querySelector('#st-tags'),
    isReview: container.querySelector('#st-is-review'),
    reviewFields: container.querySelector('#review-builder-fields'),
    score: container.querySelector('#st-score'),
    verdict: container.querySelector('#st-verdict'),
    pros: container.querySelector('#st-pros'),
    cons: container.querySelector('#st-cons'),
    body: container.querySelector('#st-body'),
    preview: container.querySelector('#studio-preview'),
    metrics: container.querySelector('#studio-metrics'),
    status: container.querySelector('#studio-save-status'),
    panes: container.querySelector('#studio-panes'),
  };

  function collectData() {
    const title = el.title.value.trim();
    const isReview = el.isReview.checked;
    return {
      title: title || 'Untitled Dispatch',
      slug: existingPost ? existingPost.slug : slugify(title || `dispatch-${Date.now()}`),
      date: existingPost ? existingPost.date : new Date().toISOString().slice(0, 10),
      category: el.category.value,
      author: el.author.value.trim() || 'Editorial Desk',
      cover: el.cover.value.trim() || COVER_PRESETS[0].src,
      summary: el.summary.value.trim(),
      featured: existingPost ? existingPost.featured : false,
      tags: el.tags.value
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      isReview,
      score: isReview ? Number(el.score.value || 8.5) : null,
      verdict: isReview ? el.verdict.value.trim() : '',
      pros: isReview
        ? el.pros.value
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean)
        : [],
      cons: isReview
        ? el.cons.value
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean)
        : [],
      body: el.body.value,
    };
  }

  function updatePreview() {
    const data = collectData();
    const { html } = renderMarkdown(data.body);
    const rt = estimateReadingTime(data.body);
    el.metrics.textContent = `${rt.words} words · ${rt.label}`;

    const scoreHtml =
      data.score !== null
        ? `<span class="score-pill">${Number(data.score).toFixed(1)} / 10</span>`
        : '';

    const verdictHtml =
      data.score !== null
        ? `
        <div class="verdict-card" style="margin-top:28px;">
          <div class="verdict-top">
            <div>
              <div class="verdict-label">Savepoint Verdict</div>
              <h3 class="verdict-headline">${escapeHtml(data.title)}</h3>
            </div>
            <div class="verdict-score-box">
              <span class="verdict-score-num">${Number(data.score).toFixed(1)}</span>
              <span class="verdict-score-max">OUT OF 10</span>
            </div>
          </div>
          ${data.verdict ? `<p class="verdict-summary">${escapeHtml(data.verdict)}</p>` : ''}
          <div class="pros-cons-grid">
            <div>
              <div class="pc-heading">What Shines</div>
              <ul class="pros-list">${data.pros.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul>
            </div>
            <div>
              <div class="pc-heading">Held Back By</div>
              <ul class="cons-list">${data.cons.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}</ul>
            </div>
          </div>
        </div>`
        : '';

    el.preview.innerHTML = `
      <div class="preview-card-header">
        ${data.cover ? `<img src="${escapeHtml(data.cover)}" alt="Cover preview" />` : ''}
        <div style="display:flex; align-items:center; gap:10px;">
          <span class="cat-pill cat-pill--inline">${escapeHtml(data.category)}</span>
          ${scoreHtml}
        </div>
        <h2>${escapeHtml(data.title)}</h2>
        ${data.summary ? `<p style="margin:6px 0 0; color:var(--ink-secondary);">${escapeHtml(data.summary)}</p>` : ''}
      </div>
      <div class="prose">${html}</div>
      ${verdictHtml}
    `;

    // Autosave new drafts
    if (!existingPost) {
      store.saveDraft(data);
    }
  }

  // Insert formatting helper
  function wrapSelection(before, after = '', placeholder = 'text') {
    const ta = el.body;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const selected = ta.value.slice(start, end) || placeholder;
    const replacement = `${before}${selected}${after}`;
    ta.setRangeText(replacement, start, end, 'select');
    ta.focus();
    updatePreview();
  }

  container.querySelectorAll('.tool-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.insert;
      switch (action) {
        case 'h2':
          wrapSelection('\n## ', '\n', 'Section Heading');
          break;
        case 'h3':
          wrapSelection('\n### ', '\n', 'Subheading');
          break;
        case 'bold':
          wrapSelection('**', '**', 'bold text');
          break;
        case 'italic':
          wrapSelection('*', '*', 'italic emphasis');
          break;
        case 'quote':
          wrapSelection('\n> "', '"\n', 'Memorable quote from the review');
          break;
        case 'callout':
          wrapSelection('\n> [!TIP] ', '\n', 'Share a gameplay insight or accessibility note here.');
          break;
        case 'list':
          wrapSelection('\n- ', '\n- Second point\n', 'First point');
          break;
        case 'table':
          wrapSelection(
            '\n| Platform | Resolution | Frame Rate |\n| --- | --- | --- |\n| PC | 4K | 120 fps |\n| Handheld | 800p | 60 fps |\n',
            '',
            ''
          );
          break;
        case 'link':
          wrapSelection('[', '](https://example.com)', 'link label');
          break;
        case 'divider':
          wrapSelection('\n---\n', '', '');
          break;
      }
    });
  });

  // Keyboard shortcuts
  el.body.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      wrapSelection('**', '**', 'bold text');
    } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'i') {
      e.preventDefault();
      wrapSelection('*', '*', 'italic text');
    }
  });

  // View mode toggle
  container.querySelectorAll('.mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      el.panes.dataset.mode = btn.dataset.mode;
    });
  });

  // Cover presets
  container.querySelectorAll('.cover-preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      el.cover.value = btn.dataset.preset;
      container.querySelectorAll('.cover-preset-btn').forEach((b) => b.classList.remove('selected'));
      btn.classList.add('selected');
      updatePreview();
    });
  });

  // Image upload
  el.coverUpload.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const path = await store.uploadImage(file);
      el.cover.value = path;
      updatePreview();
      showToast('Cover image ready!');
    } catch {
      showToast('Could not read uploaded image.');
    }
  });

  // Toggle review card builder
  el.isReview.addEventListener('change', () => {
    el.reviewFields.hidden = !el.isReview.checked;
    updatePreview();
  });

  // Live update listeners
  [el.title, el.summary, el.category, el.author, el.cover, el.tags, el.score, el.verdict, el.pros, el.cons, el.body].forEach(
    (input) => input.addEventListener('input', updatePreview)
  );

  // Download .md file
  container.querySelector('#studio-download-btn').addEventListener('click', () => {
    const data = collectData();
    const md = serializeMarkdownPost(data);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${data.slug}.md`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${data.slug}.md`);
  });

  // Reset blank
  container.querySelector('#studio-reset-btn').addEventListener('click', () => {
    store.clearDraft();
    el.title.value = '';
    el.summary.value = '';
    el.body.value = STARTER_TEMPLATE;
    updatePreview();
    showToast('Started a fresh draft.');
  });

  // Publish
  container.querySelector('#studio-publish-btn').addEventListener('click', async () => {
    if (!el.title.value.trim()) {
      showToast('Please add a headline before publishing.');
      el.title.focus();
      return;
    }
    const data = collectData();
    const { post, persistedTo } = await store.savePost(data);
    if (!existingPost) store.clearDraft();
    showToast(
      persistedTo === 'disk'
        ? `Published "${post.title}" to posts/${post.slug}.md!`
        : `Published "${post.title}" locally! Click Download .md to add to Git.`
    );
    navigate(`#/post/${post.slug}`);
  });

  updatePreview();
}
