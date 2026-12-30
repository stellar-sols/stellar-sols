// Shared by index.html and blog.html: config, theme, links and Markdown.
export { poster } from './art.js';

export const $ = (selector, root = document) => root.querySelector(selector);

export const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const slugify = value => String(value ?? '').toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');

export function safeUrl(value, base = location.href) {
  if (!value) return '';
  try {
    const url = new URL(value, base);
    return ['http:', 'https:', 'mailto:'].includes(url.protocol) ? url.href : '';
  } catch { return ''; }
}

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export async function loadConfig() {
  const response = await fetch('config.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error(`config.json returned ${response.status}`);
  const config = await response.json();
  built = !!config.built;
  config.site ??= {};
  config.sections ??= {};
  config.projects = (config.projects ?? []).map((project, i) => {
    const name = project.name || project.repo?.split('/').pop() || `Project ${i + 1}`;
    return { ...project, name, slug: project.slug || slugify(name) };
  });
  // Drafts show while previewing on your own computer, never on the published site.
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  config.posts = (config.blog?.posts ?? [])
    .filter(post => local || !post.draft)
    .map((post, i) => ({ ...post, title: post.title || post.file, slug: post.slug || slugify(post.title || post.file || i + 1) }))
    .sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')));
  return config;
}

// Colours and fonts
export function applyLook({ theme = {} }) {
  const root = document.documentElement.style;
  for (const [key, value] of Object.entries(theme.colors ?? {})) if (value) root.setProperty(`--${slugify(key)}`, value);
  for (const key of ['display', 'body', 'mono']) if (theme.fonts?.[key]) root.setProperty(`--${key}`, theme.fonts[key]);
  if (theme.fonts?.googleFonts) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${theme.fonts.googleFonts}&display=swap`;
    document.head.append(link);
  }
  if (theme.colors?.navy) $('meta[name="theme-color"]').content = theme.colors.navy;
}

export function applyTheme(config) {
  applyLook(config);
  const { site, assets = {} } = config;
  if (assets.favicon) $('link[rel="icon"]').href = assets.favicon;
  const logo = $('#logo');
  if (assets.wordmark) logo.src = assets.wordmark;
  logo.alt = site.name || 'Home';
  const github = site.githubUsername ? `https://github.com/${encodeURIComponent(site.githubUsername)}` : '';
  const navGithub = $('#navGithub');
  navGithub.hidden = !github;
  if (github) navGithub.href = github;
  $('#navBlog').hidden = !config.posts.length;
  $('#rss').hidden = !built || !config.posts.length;
  $('#footerName').textContent = [site.name, site.location].filter(Boolean).join(', ');
}

export function formatDate(value) {
  if (!value) return '';
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.valueOf()) ? value
    : new Intl.DateTimeFormat('en', { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
}

// Contact links from config.json. Each social value can be a username or a full link; empty ones are skipped.
const NETWORKS = {
  linkedin: ['LinkedIn', 'https://www.linkedin.com/in/'],
  x: ['X', 'https://x.com/'],
  youtube: ['YouTube', 'https://www.youtube.com/@'],
  instagram: ['Instagram', 'https://www.instagram.com/'],
  leetcode: ['LeetCode', 'https://leetcode.com/u/'],
  devto: ['DEV', 'https://dev.to/'],
  hashnode: ['Hashnode', 'https://hashnode.com/@'],
  medium: ['Medium', 'https://medium.com/@']
};
export function contactLinks(site) {
  const text = value => (typeof value === 'string' ? value.trim() : '');
  const social = Object.entries(site.social ?? {}).map(([key, raw]) => {
    const value = text(raw);
    const [label, base] = NETWORKS[key.toLowerCase()] ?? [key, ''];
    if (!value) return null;
    if (/^https?:\/\//i.test(value)) return { label, url: value };
    if (/^[\w-]+(\.[\w-]+)+\//.test(value)) return { label, url: `https://${value}` }; // pasted without https://
    return base && { label, url: base + encodeURIComponent(value.replace(/^@|^in\/|\/$/g, '')) };
  });
  const email = text(site.email), github = text(site.githubUsername), resume = text(site.resume);
  return [
    email && { label: email, url: `mailto:${email}` },
    ...social,
    github && { label: 'GitHub', url: `https://github.com/${encodeURIComponent(github)}` },
    resume && { label: 'Résumé', url: resume },
    ...(site.links ?? [])
  ].filter(link => link && link.label && safeUrl(link.url));
}

// Relative links and images resolve against the Markdown file, not this page.
export function renderMarkdown(target, source, base) {
  const markdown = source.replace(/^---\r?\n[\s\S]*?\r?\n---(\r?\n|$)/, ''); // settings at the top of a post
  if (!window.marked || !window.DOMPurify) {
    const pre = document.createElement('pre');
    pre.textContent = markdown;
    target.replaceChildren(pre);
    return;
  }
  target.innerHTML = DOMPurify.sanitize(marked.parse(markdown, { gfm: true }), { USE_PROFILES: { html: true } });
  for (const link of target.querySelectorAll('a[href]')) {
    const href = link.getAttribute('href');
    if (href.startsWith('#')) { link.replaceWith(...link.childNodes); continue; }
    link.href = safeUrl(href, base.links ?? base.files);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  for (const image of target.querySelectorAll('img')) {
    image.src = safeUrl(image.getAttribute('src'), base.files);
    image.loading = 'lazy';
  }
}

// Built sites have a page for each post, which is what gives shared links their own preview.
let built = false;
export const postUrl = post => (built ? `${encodeURIComponent(post.slug)}.html` : `blog.html?post=${encodeURIComponent(post.slug)}`);

// Anything with data-terminal opens the terminal, and so does the ` key.
export function wireTerminal(config) {
  const open = async () => {
    try { (await import('./terminal.js')).openTerminal(config); }
    catch (error) { console.error('The terminal could not load.', error); }
  };
  for (const button of document.querySelectorAll('[data-terminal]')) {
    button.hidden = false;
    button.addEventListener('click', open);
  }
  addEventListener('keydown', event => {
    if (event.key !== '`' || event.metaKey || event.ctrlKey || event.altKey) return;
    if (document.querySelector('dialog[open]') || event.target.closest?.('input, textarea, select, [contenteditable]')) return;
    event.preventDefault();
    open();
  });
}

// One post on the timeline. The list draws the trunk; each row draws its branch.
export function postRow(post) {
  const meta = [post.draft && 'Draft, only visible to you', formatDate(post.date), post.category].filter(Boolean).map(esc).join(' · ');
  return `<li class="branch"><svg viewBox="0 0 120 60" aria-hidden="true"><path d="M0 0C0 34 30 48 104 48"/><circle cx="106" cy="48" r="10"/></svg>
    <a href="${esc(postUrl(post))}" data-post="${esc(post.slug)}">
    <h3>${esc(post.title)}</h3><p>${esc(post.excerpt)}</p><small>${meta}</small></a></li>`;
}
