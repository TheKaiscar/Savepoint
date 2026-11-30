/**
 * SAVEPOINT — Content & Persistence Store
 * Loads Markdown posts from posts/index.json + posts/*.md,
 * merges locally authored drafts/posts, bookmarks, likes, comments & subscribers,
 * and seamlessly persists to disk when running python3 server.py.
 */

import { parseFrontmatter, serializeMarkdownPost, estimateReadingTime, slugify } from './markdown.js';

const STORAGE_KEYS = {
  LOCAL_POSTS: 'savepoint_local_posts_v1',
  BOOKMARKS: 'savepoint_bookmarks_v1',
  LIKES: 'savepoint_likes_v1',
  COMMENTS: 'savepoint_comments_v1',
  SUBSCRIBERS: 'savepoint_subscribers_v1',
  DRAFT: 'savepoint_studio_draft_v1',
  THEME: 'savepoint_theme_v1',
};

export const COVER_PRESETS = [
  {
    label: 'Hollow Knight: Silksong',
    src: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1030300/26950369fe4b03c2268620eb9815c8a246aa0b06/ss_26950369fe4b03c2268620eb9815c8a246aa0b06.1920x1080.jpg',
  },
  {
    label: 'Stardew Valley',
    src: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/413150/ss_b887651a93b0525739049eb4194f633de2df75be.1920x1080.jpg',
  },
  {
    label: 'Inertial Drift',
    src: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1184480/ss_e0154ed695820352b129e1a3bd12e73e5bdd9340.1920x1080.jpg',
  },
  {
    label: 'Switch OLED & Steam Deck',
    src: 'https://upload.wikimedia.org/wikipedia/commons/d/d6/Comparison_of_Nintendo_Switch%2C_Nintendo_Switch_OLED%2C_and_Steam_Deck.jpg',
  },
  {
    label: 'Tunic',
    src: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/553420/ss_9c0184ba83022786f74f4a70ebae5c47d2a3c35c.1920x1080.jpg',
  },
  {
    label: 'Into the Breach',
    src: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/590380/ss_6113590509c195f98fa64cd738df534762e0c358.1920x1080.jpg',
  },
];

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('Storage quota warning:', err);
  }
}

class BlogStore {
  constructor() {
    this.posts = [];
    this.serverWritable = false;
    this.loaded = false;
  }

  async init() {
    if (this.loaded) return this.posts;

    // Check if local Python CMS server API is available
    try {
      const ping = await fetch('/api/health');
      if (ping.ok) {
        const data = await ping.json();
        this.serverWritable = Boolean(data.writable);
      }
    } catch {
      this.serverWritable = false;
    }

    await this.reloadPosts();
    this.loaded = true;
    return this.posts;
  }

  async reloadPosts() {
    const map = new Map();

    // 1. Load static Markdown posts via posts/index.json
    try {
      const res = await fetch(`posts/index.json?t=${Date.now()}`);
      if (res.ok) {
        const manifest = await res.json();
        const items = await Promise.all(
          manifest.map(async (entry) => {
            try {
              const mdRes = await fetch(`posts/${entry.file}?t=${Date.now()}`);
              const raw = await mdRes.text();
              const { meta, body } = parseFrontmatter(raw);
              return this.normalizePost({ ...entry, ...meta, body, source: 'file' });
            } catch {
              return this.normalizePost({ ...entry, body: '', source: 'file' });
            }
          })
        );
        items.forEach((p) => map.set(p.slug, p));
      }
    } catch (err) {
      console.warn('Could not fetch posts/index.json:', err);
    }

    // 2. Merge browser-published posts (for static / GitHub Pages usage)
    const localPosts = readJSON(STORAGE_KEYS.LOCAL_POSTS, []);
    localPosts.forEach((p) => {
      const normalized = this.normalizePost({ ...p, source: p.source || 'local' });
      map.set(normalized.slug, normalized);
    });

    this.posts = Array.from(map.values()).sort((a, b) => new Date(b.date) - new Date(a.date));
    return this.posts;
  }

  normalizePost(raw) {
    const body = raw.body || '';
    const rt = estimateReadingTime(body);
    const slug = raw.slug || slugify(raw.title || 'untitled-post');
    return {
      slug,
      title: raw.title || 'Untitled Dispatch',
      date: raw.date || new Date().toISOString().slice(0, 10),
      category: raw.category || 'Essays',
      author: raw.author || 'Editorial Desk',
      cover: raw.cover || COVER_PRESETS[0].src,
      summary: raw.summary || '',
      featured: Boolean(raw.featured),
      tags: Array.isArray(raw.tags) ? raw.tags : [],
      score: raw.score !== undefined && raw.score !== '' && raw.score !== null ? Number(raw.score) : null,
      verdict: raw.verdict || '',
      pros: Array.isArray(raw.pros) ? raw.pros : [],
      cons: Array.isArray(raw.cons) ? raw.cons : [],
      body,
      readingTime: rt.label,
      wordCount: rt.words,
      source: raw.source || 'file',
    };
  }

  getAllPosts() {
    return this.posts;
  }

  getPost(slug) {
    return this.posts.find((p) => p.slug === slug) || null;
  }

  async savePost(postInput) {
    const post = this.normalizePost(postInput);
    const markdown = serializeMarkdownPost(post);

    // If local server is running, write directly to posts/<slug>.md!
    if (this.serverWritable) {
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: post.slug, markdown }),
      });
      if (res.ok) {
        // Remove any stale localStorage shadow copy
        const locals = readJSON(STORAGE_KEYS.LOCAL_POSTS, []).filter((p) => p.slug !== post.slug);
        writeJSON(STORAGE_KEYS.LOCAL_POSTS, locals);
        await this.reloadPosts();
        return { post, persistedTo: 'disk' };
      }
    }

    // Fallback: save to browser localStorage (works on static hosts)
    const locals = readJSON(STORAGE_KEYS.LOCAL_POSTS, []).filter((p) => p.slug !== post.slug);
    locals.unshift({ ...post, source: 'local' });
    writeJSON(STORAGE_KEYS.LOCAL_POSTS, locals);
    await this.reloadPosts();
    return { post, persistedTo: 'browser' };
  }

  async uploadImage(file) {
    if (this.serverWritable) {
      const dataUrl = await this.readFileAsDataUrl(file);
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: file.name, dataUrl }),
      });
      if (res.ok) {
        const json = await res.json();
        return json.path;
      }
    }
    return this.readFileAsDataUrl(file);
  }

  readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  // Bookmarks
  getBookmarks() {
    return readJSON(STORAGE_KEYS.BOOKMARKS, []);
  }

  isBookmarked(slug) {
    return this.getBookmarks().includes(slug);
  }

  toggleBookmark(slug) {
    const list = new Set(this.getBookmarks());
    let saved;
    if (list.has(slug)) {
      list.delete(slug);
      saved = false;
    } else {
      list.add(slug);
      saved = true;
    }
    writeJSON(STORAGE_KEYS.BOOKMARKS, Array.from(list));
    return { saved, count: list.size };
  }

  // Likes
  getLikesMap() {
    return readJSON(STORAGE_KEYS.LIKES, {});
  }

  getLikeState(slug) {
    const map = this.getLikesMap();
    const base = 18 + (slug.length * 7) % 64;
    const entry = map[slug] || { liked: false, delta: 0 };
    return { liked: entry.liked, count: base + entry.delta };
  }

  toggleLike(slug) {
    const map = this.getLikesMap();
    const cur = map[slug] || { liked: false, delta: 0 };
    const nextLiked = !cur.liked;
    map[slug] = { liked: nextLiked, delta: nextLiked ? cur.delta + 1 : Math.max(0, cur.delta - 1) };
    writeJSON(STORAGE_KEYS.LIKES, map);
    return this.getLikeState(slug);
  }

  // Comments
  getComments(slug) {
    const all = readJSON(STORAGE_KEYS.COMMENTS, {});
    return all[slug] || [];
  }

  addComment(slug, author, text) {
    const all = readJSON(STORAGE_KEYS.COMMENTS, {});
    const list = all[slug] || [];
    const item = {
      id: Date.now(),
      author: author.trim() || 'Player One',
      text: text.trim(),
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    };
    list.unshift(item);
    all[slug] = list;
    writeJSON(STORAGE_KEYS.COMMENTS, all);
    return list;
  }

  // Newsletter
  addSubscriber(name, email) {
    const list = readJSON(STORAGE_KEYS.SUBSCRIBERS, []);
    const exists = list.some((s) => s.email.toLowerCase() === email.toLowerCase());
    if (!exists) {
      list.push({ name: name.trim(), email: email.trim(), joinedAt: new Date().toISOString() });
      writeJSON(STORAGE_KEYS.SUBSCRIBERS, list);
    }
    return { exists, total: list.length };
  }

  // Studio Draft Autosave
  getDraft() {
    return readJSON(STORAGE_KEYS.DRAFT, null);
  }

  saveDraft(draft) {
    writeJSON(STORAGE_KEYS.DRAFT, draft);
  }

  clearDraft() {
    localStorage.removeItem(STORAGE_KEYS.DRAFT);
  }

  // Theme
  getTheme() {
    return localStorage.getItem(STORAGE_KEYS.THEME) || 'light';
  }

  setTheme(theme) {
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
  }
}

export const store = new BlogStore();
