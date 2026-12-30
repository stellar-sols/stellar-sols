// Builds the published site into dist/. Needs Node 22 or newer and no packages.
//
//   node tools/build.mjs --serve    preview on your computer, drafts included
//   SITE_URL=https://… node tools/build.mjs    full build, as GitHub runs it
//
// It finds posts in blog/, gives each one its own page, and makes the RSS feed and preview images.
import fs from 'node:fs/promises';
import { watch } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { esc, slugify } from '../site.js';
import { takeScreenshots } from './screenshots.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const serving = process.argv.includes('--serve');
let port = 8000;
const RESERVED = ['index', 'blog', '404'];

function frontMatter(text) {
  const block = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  const fields = {};
  for (const line of block?.[1].split(/\r?\n/) ?? []) {
    const pair = line.match(/^(\w+)\s*:\s*(.*?)\s*$/);
    if (!pair) continue;
    const value = pair[2].replace(/^(["'])(.*)\1$/, '$2');
    fields[pair[1]] = value === 'true' ? true : value === 'false' ? false : value;
  }
  return { fields, body: block ? text.slice(block[0].length) : text };
}

const plain = markdown => markdown
  .replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/[*`~]|\b_|_\b/g, '').replace(/\s+/g, ' ').trim();

// Without a date in the file, use the day it was first committed, or last saved if it is new.
async function firstDate(file) {
  try {
    const days = execFileSync('git', ['log', '--follow', '--diff-filter=A', '--format=%as', '--', file], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (days) return days.split('\n').at(-1);
  } catch { /* not a git folder */ }
  return (await fs.stat(file)).mtime.toLocaleDateString('sv-SE'); // 2027-01-15, in local time
}

async function readPosts(config) {
  const folder = path.join(root, 'blog');
  const files = (await fs.readdir(folder).catch(() => [])).filter(name => name.endsWith('.md'));
  const listed = new Map((config.blog?.posts ?? []).map(post => [post.file, post]));
  for (const file of listed.keys()) {
    if (!files.includes(file)) throw new Error(`config.json lists the post "${file}", but blog/${file} does not exist.`);
  }
  const posts = await Promise.all(files.map(async file => {
    const { fields, body } = frontMatter(await fs.readFile(path.join(folder, file), 'utf8'));
    const name = file.replace(/\.md$/, '');
    const words = name.replace(/^\d{4}-\d{2}-\d{2}-/, '').replace(/[-_]+/g, ' ');
    const paragraph = plain(body.replace(/```[\s\S]*?```/g, '').split(/\r?\n\s*\r?\n/).map(p => p.trim())
      .find(p => p && !/^(#|>|[-*+] |\d+\. |\||!\[|<)/.test(p)) ?? '');
    const post = {
      title: plain(body.match(/^#\s+(.+)$/m)?.[1] ?? '') || words[0].toUpperCase() + words.slice(1),
      excerpt: paragraph.length > 170 ? `${paragraph.slice(0, 170).replace(/\s+\S*$/, '')}…` : paragraph,
      ...fields, ...listed.get(file), file
    };
    post.slug ||= slugify(words);
    post.date ||= file.match(/^\d{4}-\d{2}-\d{2}(?=-)/)?.[0] ?? await firstDate(path.join(folder, file));
    const day = new Date(`${post.date}T00:00:00Z`);
    if (Number.isNaN(day.valueOf()) || day.toISOString().slice(0, 10) !== post.date) throw new Error(`blog/${file}: the date "${post.date}" should look like 2027-01-15.`);
    if (!/^[\p{L}\p{N}_-]+$/u.test(post.slug) || RESERVED.includes(post.slug)) throw new Error(`blog/${file}: the slug "${post.slug}" cannot be used. Use letters, numbers and hyphens.`);
    return post;
  }));
  const seen = new Map();
  for (const post of posts) {
    if (seen.has(post.slug)) throw new Error(`blog/${post.file} and blog/${seen.get(post.slug)} have the same slug, "${post.slug}".`);
    seen.set(post.slug, post.file);
  }
  return posts.filter(post => serving || !post.draft).sort((a, b) => b.date.localeCompare(a.date));
}

function withPreview(html, { title, description, page, card, type, date }, { base, name }) {
  const url = base + page, image = `${base}cards/${card}.png`;
  const tags = [
    `<link rel="canonical" href="${esc(url)}">`,
    `<link rel="alternate" type="application/rss+xml" title="${esc(name)}" href="feed.xml">`,
    ...Object.entries({
      'og:type': type, 'og:site_name': name, 'og:title': title, 'og:description': description, 'og:url': url,
      'og:image': image, 'og:image:width': 1200, 'og:image:height': 630, 'og:image:alt': title, 'article:published_time': date
    }).filter(([, value]) => value).map(([key, value]) => `<meta property="${key}" content="${esc(value)}">`),
    '<meta name="twitter:card" content="summary_large_image">'
  ];
  return html
    .replace(/<title>.*?<\/title>/, () => `<title>${esc(title === name ? name : `${title}, ${name}`)}</title>`)
    .replace(/<meta name="description"[^>]*>/, () => `<meta name="description" content="${esc(description)}">`)
    .replace('</head>', () => `  ${tags.join('\n  ')}\n</head>`);
}

function feed(posts, config, { base, name }) {
  const items = posts.map(post => `  <item>
    <title>${esc(post.title)}</title>
    <link>${esc(base + encodeURIComponent(post.slug))}.html</link>
    <guid>${esc(base + encodeURIComponent(post.slug))}.html</guid>
    <pubDate>${new Date(`${post.date}T00:00:00Z`).toUTCString()}</pubDate>
    <description>${esc(post.excerpt)}</description>${post.category ? `\n    <category>${esc(post.category)}</category>` : ''}
  </item>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
  <title>${esc(name)}</title>
  <link>${esc(base)}</link>
  <description>${esc(config.sections?.blog?.intro || config.site?.description || name)}</description>
  <atom:link href="${esc(base)}feed.xml" rel="self" type="application/rss+xml"/>
${items}
</channel></rss>
`;
}

async function build() {
  const text = await fs.readFile(path.join(root, 'config.json'), 'utf8').catch(() => { throw new Error('config.json is missing.'); });
  let config;
  try { config = JSON.parse(text); }
  catch (error) { throw new Error(`config.json has a mistake in it, often a missing comma or quote. ${error.message}`); }
  const address = process.env.SITE_URL || config.site?.url || (serving && `http://localhost:${port}`);
  if (!address) throw new Error('Set SITE_URL to the address of the site, for example SITE_URL=https://name.github.io');
  const about = { base: `${address.replace(/\/+$/, '')}/`, name: config.site?.name || 'Portfolio' };
  const posts = await readPosts(config);

  await fs.rm(dist, { recursive: true, force: true });
  await fs.mkdir(path.join(dist, 'cards'), { recursive: true });
  const kept = new Set(posts.map(post => post.file));
  for (const entry of await fs.readdir(root)) {
    if (entry.startsWith('.') || ['dist', 'tools', 'node_modules', 'cards', 'package.json'].includes(entry)) continue;
    await fs.cp(path.join(root, entry), path.join(dist, entry), {
      recursive: true,
      // Drafts stay out of the published site.
      filter: source => !(path.dirname(source) === path.join(root, 'blog') && source.endsWith('.md') && !kept.has(path.basename(source)))
    });
  }
  config.built = true;
  config.blog = { ...config.blog, posts };
  await fs.writeFile(path.join(dist, 'config.json'), JSON.stringify(config));
  await fs.writeFile(path.join(dist, 'feed.xml'), feed(posts, config, about));

  const [home, blog] = await Promise.all(['index.html', 'blog.html'].map(file => fs.readFile(path.join(root, file), 'utf8')));
  const site = config.site ?? {};
  await fs.writeFile(path.join(dist, 'index.html'), withPreview(home, { title: about.name, description: [site.motto, site.description].filter(Boolean).join(' '), page: '', card: 'home', type: 'website' }, about));
  await fs.writeFile(path.join(dist, 'blog.html'), withPreview(blog, { title: config.sections?.blog?.title || 'Blog', description: config.sections?.blog?.intro || '', page: 'blog.html', card: 'home', type: 'website' }, about));
  for (const post of posts) {
    await fs.writeFile(path.join(dist, `${post.slug}.html`), withPreview(blog, {
      title: post.title, description: post.excerpt, page: `${encodeURIComponent(post.slug)}.html`, card: encodeURIComponent(post.slug), type: 'article', date: post.date
    }, about));
  }
  return posts;
}

const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', md: 'text/markdown', xml: 'application/xml', pdf: 'application/pdf' };
function serve(at, host = '127.0.0.1') {
  const server = http.createServer(async (request, response) => {
    try {
      const name = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      let file = path.join(dist, name.endsWith('/') ? `${name}index.html` : name);
      if (!file.startsWith(dist + path.sep)) throw new Error('outside the site');
      if (!path.extname(file)) file += '.html'; // GitHub Pages does the same
      const data = await fs.readFile(file);
      const type = TYPES[path.extname(file).slice(1).toLowerCase()] ?? 'application/octet-stream';
      response.writeHead(200, { 'Content-Type': /^text|json|xml/.test(type) ? `${type}; charset=utf-8` : type, 'Cache-Control': 'no-store' }).end(data);
    } catch { response.writeHead(404).end('Not found'); }
  });
  return new Promise((resolve, reject) => server.on('error', reject).listen(at, host, () => resolve(server)));
}

// Another preview may already be running, so move on to the next free port.
const busy = at => fetch(`http://localhost:${at}`).then(() => true, () => false);

try {
  while (serving && await busy(port)) port++;
  const posts = await build();
  if (serving) {
    await serve(port, 'localhost');
    console.log(`Preview: http://localhost:${port} (${posts.length} posts, drafts included). Save a file, then refresh. Ctrl+C stops it.`);
    let timer;
    watch(root, { recursive: true }, (_, file) => {
      if (!file || /^(dist|\.git|tools)(\/|\\|$)/.test(file)) return;
      clearTimeout(timer);
      timer = setTimeout(() => build().then(() => console.log(`Updated after a change to ${file}`), error => console.error(`Not updated. ${error.message}`)), 200);
    });
  } else {
    const card = path.join(dist, '_card.html');
    await fs.copyFile(path.join(root, 'tools', 'card.html'), card);
    const server = await serve(0);
    const local = `http://127.0.0.1:${server.address().port}/_card.html`;
    try {
      await takeScreenshots([
        { url: local, file: path.join(dist, 'cards', 'home.png') },
        ...posts.map(post => ({ url: `${local}?post=${encodeURIComponent(post.slug)}`, file: path.join(dist, 'cards', `${post.slug}.png`) }))
      ]);
    } finally {
      server.close();
      server.closeAllConnections();
      await fs.rm(card);
    }
    console.log(`Built dist/ with ${posts.length} posts and ${posts.length + 1} preview images.`);
  }
} catch (error) {
  console.error(`Build stopped. ${error.message}`);
  process.exitCode = 1;
}
