import { $, esc, slugify, loadConfig, applyTheme, renderMarkdown, formatDate, poster, postRow, postUrl, wireTerminal } from './site.js';

let config, active = null, topic = '', marks = [];
const list = $('#list'), article = $('#article'), status = $('#shareStatus');
const address = post => new URL(postUrl(post), location.href).href;
const details = post => [post.draft && 'Draft, only visible to you', formatDate(post.date), post.category].filter(Boolean).join(' · ');

const panel = post => `<a class="file wide" href="${esc(postUrl(post))}" data-post="${esc(post.slug)}">
  <div class="file-art">${poster(post)}</div>
  <div class="file-text"><h2>${esc(post.title)}</h2><p>${esc(post.excerpt)}</p><small>${esc(details(post))}</small></div></a>`;

// ---- List ----
function renderList() {
  const { posts } = config;
  const topics = [...new Set(posts.map(p => p.category).filter(Boolean))];
  $('#topics').hidden = topics.length < 2 || posts.length < 4;
  $('#topics').innerHTML = ['', ...topics].map(t =>
    `<button type="button" data-topic="${esc(t)}" aria-pressed="${t === topic}">${esc(t || 'All posts')}</button>`).join('');
  const [latest, ...older] = posts.filter(p => !topic || p.category === topic);
  $('#latest').innerHTML = latest ? panel(latest) : '<p class="notice">No posts yet.</p>';
  const years = Map.groupBy ? Map.groupBy(older, yearOf) : group(older);
  $('#years').innerHTML = [...years].map(([year, items]) =>
    `<section class="year"><h2>${esc(year)}</h2><ul class="timeline">${items.map(postRow).join('')}</ul></section>`).join('');
  $('#years').hidden = !older.length;
}
const yearOf = post => String(post.date ?? '').slice(0, 4) || 'Undated';
function group(posts) {
  const map = new Map();
  for (const post of posts) map.set(yearOf(post), [...(map.get(yearOf(post)) ?? []), post]);
  return map;
}
$('#topics').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  topic = button.dataset.topic;
  renderList();
  $(`#topics [aria-pressed="true"]`).focus();
});

function showList() {
  active = null;
  article.hidden = true;
  list.hidden = false;
  document.title = `Blog, ${config.site.name || ''}`;
}

// ---- Article ----
function dressCode(body) {
  for (const code of body.querySelectorAll('pre > code')) {
    const language = code.className.match(/language-([\w+#-]+)/)?.[1] ?? '';
    const text = code.textContent;
    if (window.hljs?.getLanguage(language)) hljs.highlightElement(code);
    const pre = code.parentElement;
    pre.tabIndex = 0;
    const box = document.createElement('div');
    box.className = 'code';
    box.innerHTML = `<div class="code-bar"><span>${esc(language)}</span><button type="button">Copy code</button></div>`;
    pre.replaceWith(box);
    box.append(pre);
    const button = $('button', box);
    button.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(text); button.textContent = 'Copied'; }
      catch { button.textContent = 'Select the code to copy it'; }
      setTimeout(() => { button.textContent = 'Copy code'; }, 2000);
    });
  }
}

function buildContents(body) {
  const used = new Set();
  const headings = [...body.querySelectorAll('h2')];
  for (const heading of headings) {
    const base = `s-${slugify(heading.textContent) || 'section'}`;
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    heading.id = id;
  }
  $('#contents').hidden = headings.length < 2;
  $('#contents ul').innerHTML = headings.map(h => `<li><a href="#${esc(h.id)}">${esc(h.textContent)}</a></li>`).join('');
  marks = headings.map((heading, i) => ({ heading, link: $('#contents ul').children[i].firstElementChild }));
  track();
}

async function showPost(post) {
  active = post;
  marks = [];
  list.hidden = true;
  article.hidden = false;
  status.textContent = '';
  document.title = `${post.title}, ${config.site.name || 'Blog'}`;
  $('#postTitle').textContent = post.title;
  $('#postExcerpt').textContent = post.excerpt || '';
  $('#postMeta').textContent = details(post);
  $('#postArt').innerHTML = poster(post);
  $('#contents').hidden = true;
  const { posts } = config;
  const next = posts[posts.indexOf(post) + 1] ?? posts[0];
  $('#next').hidden = posts.length < 2;
  $('#nextPost').innerHTML = panel(next);
  showComments(post);
  const body = $('#postBody');
  body.innerHTML = '<p>Loading…</p>';
  scrollTo({ top: 0, behavior: 'instant' });
  const file = String(post.file ?? '');
  try {
    if (!file || file.split('/').includes('..')) throw new Error('config.json has no valid file for this post');
    const url = new URL(`blog/${file.split('/').map(encodeURIComponent).join('/')}`, location.href).href;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`blog/${file} returned ${response.status}`);
    const text = await response.text();
    if (active !== post) return;
    renderMarkdown(body, text, { files: url });
    const heading = body.querySelector('h1');
    if (heading?.textContent.trim() === post.title.trim()) heading.remove();
    $('#postMeta').textContent = `${details(post)} · ${Math.max(1, Math.ceil(text.split(/\s+/).length / 220))} min read`;
    dressCode(body);
    buildContents(body);
    if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
  } catch (error) {
    if (active === post) body.innerHTML = `<p class="notice">This post could not be loaded (${esc(error.message)}).</p>`;
  }
}

// Comments live in GitHub Discussions, through giscus.app. They load when the reader gets near them.
function showComments(post) {
  const { repo, repoId, category, categoryId } = config.comments ?? {};
  const ready = [repo, repoId, category, categoryId].every(Boolean);
  $('#comments').hidden = !ready;
  if (!ready) return;
  const script = document.createElement('script');
  const settings = {
    repo, repoId, category, categoryId, mapping: 'specific', term: post.slug, strict: '1',
    reactionsEnabled: '1', emitMetadata: '0', inputPosition: 'top', theme: 'noborder_light', lang: 'en', loading: 'lazy'
  };
  Object.assign(script.dataset, settings);
  script.src = 'https://giscus.app/client.js';
  script.crossOrigin = 'anonymous';
  script.async = true;
  const thread = document.createElement('div');
  thread.className = 'giscus';
  $('#thread').replaceChildren(thread, script);
}

// Reading progress fills the contents timeline, or the bar at the top on small screens.
function track() {
  if (!active) { $('#progress').style.transform = 'scaleX(0)'; return; }
  const box = $('#postBody').getBoundingClientRect();
  const line = innerHeight * 0.35;
  const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  const done = atEnd ? 1 : Math.min(1, Math.max(0, (line - box.top) / box.height));
  $('#progress').style.transform = `scaleX(${done})`;
  let current = -1;
  marks.forEach(({ heading }, i) => { if (heading.getBoundingClientRect().top <= line) current = i; });
  marks.forEach(({ link }, i) => {
    link.classList.toggle('passed', i <= current);
    if (i === current) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current');
  });
  // The line reaches the current heading, then moves on as its section is read.
  const rail = $('#contents ul');
  if (!marks.length || !rail.offsetHeight) return;
  const spot = i => marks[i].link.offsetTop + 14;
  let reach = 0;
  if (current >= 0) {
    const start = marks[current].heading.getBoundingClientRect().top;
    const last = current === marks.length - 1;
    const end = last ? box.bottom : marks[current + 1].heading.getBoundingClientRect().top;
    const share = Math.min(1, Math.max(0, (line - start) / (end - start)));
    reach = spot(current) + share * ((last ? rail.offsetHeight : spot(current + 1)) - spot(current));
  }
  rail.style.setProperty('--reach', `${reach}px`);
}
addEventListener('scroll', track, { passive: true });
addEventListener('resize', track);

// ---- Moving between the two ----
function followAddress() {
  // Either blog.html?post=name or, on the built site, name.html
  const page = decodeURIComponent(location.pathname.split('/').pop()).replace(/\.html$/, '');
  const slug = new URLSearchParams(location.search).get('post') ?? (page === 'blog' ? null : page);
  const post = config.posts.find(p => p.slug === slug || (slug && p.file === slug));
  $('#missing').hidden = !slug || !!post;
  if (post && post === active) return; // only the #section changed
  if (post) showPost(post); else showList();
  track();
}
document.addEventListener('click', event => {
  const link = event.target.closest('a[data-post], a[data-list]');
  if (!link || !config || event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
  event.preventDefault();
  history.pushState(null, '', link.href);
  followAddress();
  $(active ? '#postTitle' : '#listTitle').focus({ preventScroll: true });
  scrollTo({ top: 0, behavior: 'instant' });
});
addEventListener('popstate', followAddress);

$('#share').hidden = !navigator.share;
$('#share').addEventListener('click', async () => {
  try { await navigator.share({ title: active.title, text: active.excerpt || '', url: address(active) }); }
  catch (error) { if (error.name !== 'AbortError') status.textContent = 'Sharing did not work here. Copy the link instead.'; }
});
$('#copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(address(active)); status.textContent = 'Link copied.'; }
  catch { status.textContent = `Copy this link: ${address(active)}`; }
});

try {
  config = await loadConfig();
  applyTheme(config);
  const { site, sections, assets } = config;
  $('#listTitle').textContent = sections.blog?.title || 'Blog';
  $('#listIntro').textContent = sections.blog?.intro || '';
  $('#authorName').textContent = [site.author, site.name].filter(Boolean).join(', ');
  $('#authorNote').textContent = site.motto || site.role || '';
  if (assets?.socialAvatar) $('#authorMark').src = assets.socialAvatar;
  $('#authorLink span').textContent = sections.contact?.title || 'Get in touch';
  renderList();
  wireTerminal(config);
  followAddress();
} catch (error) {
  $('#listTitle').textContent = 'The blog could not load';
  $('#listIntro').textContent = `${error.message}. Check that config.json is valid JSON and that the site is running from a web server.`;
}
