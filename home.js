import { $, esc, safeUrl, loadConfig, applyTheme, renderMarkdown, poster, postRow, contactLinks, wireTerminal } from './site.js';
import { drawDisc, drawStars } from './disc.js';

const dialog = $('#project');
let config;

const repoPath = project => /^[\w.-]+\/[\w.-]+$/.test(project.repo ?? '') ? project.repo : '';
const projectLink = project => safeUrl(project.url) || (repoPath(project) ? `https://github.com/${project.repo}` : '');

function readmeSource(project) {
  if (project.readmeUrl) {
    const url = safeUrl(project.readmeUrl);
    return { url, files: url };
  }
  const repo = repoPath(project);
  if (!repo) return null;
  const branch = project.branch || 'HEAD';
  const files = `https://raw.githubusercontent.com/${repo}/${branch}/`;
  return { url: `${files}README.md`, files, links: `https://github.com/${repo}/blob/${branch}/` };
}

const kind = project => [project.category, project.language].filter(Boolean).map(esc).join(' · ');

function renderProjects(projects) {
  if (!projects.length) {
    $('#files').innerHTML = '<p class="notice">No projects yet. Add one to <code>projects</code> in <code>config.json</code>.</p>';
    return;
  }
  let featured = projects.filter(p => p.featured);
  if (!featured.length) featured = projects.slice(0, 2);
  const rest = projects.filter(p => !featured.includes(p));
  $('#files').innerHTML = featured.map(p => `<a class="file" href="#project-${esc(p.slug)}">
    <div class="file-art">${poster(p)}</div>
    <div class="file-text"><h3>${esc(p.name)}</h3><p>${esc(p.description)}</p><small>${kind(p)}</small></div></a>`).join('');
  $('#more').innerHTML = rest.map(p => `<li><a href="#project-${esc(p.slug)}">
    <div class="more-art">${poster(p)}</div><h3>${esc(p.name)}</h3><p>${esc(p.description)}</p><small>${kind(p)}</small></a></li>`).join('');
}

async function openProject(project) {
  $('#projectName').textContent = project.name;
  $('#projectKind').innerHTML = kind(project);
  $('#projectArt').innerHTML = poster(project);
  const link = $('#projectLink');
  link.href = projectLink(project) || '#';
  link.hidden = !projectLink(project);
  link.firstElementChild.textContent = project.url ? 'Visit project' : 'View repository';
  const body = $('#readme');
  body.innerHTML = '<p>Loading…</p>';
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  const source = readmeSource(project);
  if (!source) { body.innerHTML = `<p>${esc(project.description)}</p>`; return; }
  try {
    const response = await fetch(source.url);
    if (!response.ok) throw new Error(`the server returned ${response.status}`);
    const text = await response.text();
    if ($('#projectName').textContent !== project.name) return;
    renderMarkdown(body, text, source);
    const heading = body.querySelector('h1');
    if (heading?.textContent.trim().toLowerCase() === project.name.toLowerCase()) heading.remove();
  } catch (error) {
    if ($('#projectName').textContent !== project.name) return;
    body.innerHTML = `<p>${esc(project.description)}</p><p class="notice">The README could not be loaded (${esc(error.message)}).</p>`;
  }
}

// The address is the state: #project-name opens that project, so it can be shared.
function followAddress() {
  const slug = decodeURIComponent(location.hash).replace(/^#project-/, '');
  const project = location.hash.startsWith('#project-') && config.projects.find(p => p.slug === slug);
  if (project) openProject(project);
  else if (dialog.open) dialog.close();
}
dialog.addEventListener('close', () => {
  if (location.hash.startsWith('#project-')) history.replaceState(null, '', location.pathname + location.search);
});
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
$('#closeProject').addEventListener('click', () => dialog.close());

try {
  config = await loadConfig();
  const { site, sections, projects, posts } = config;
  applyTheme(config);
  document.title = [site.title || site.name, site.role].filter(Boolean).join(', ');
  $('meta[name="description"]').content = site.description || '';
  $('#name').textContent = site.title || site.name || '';
  $('#motto').textContent = site.motto || '';
  $('#author').textContent = site.author ? `By ${site.author}` : '';
  $('#author').hidden = !site.author;
  $('#intro').textContent = site.description || '';
  drawStars($('#stars'));
  const github = site.githubUsername ? `https://github.com/${encodeURIComponent(site.githubUsername)}` : '';
  drawDisc($('#disc'), projects, [
    { name: sections.contact?.title || 'Contact', href: '#contact' },
    github && { name: 'GitHub', href: github },
    posts.length && { name: 'Blog', href: 'blog.html' }
  ].filter(Boolean));

  $('#projectsTitle').textContent = sections.projects?.title || 'Projects';
  $('#projectsIntro').textContent = sections.projects?.intro || '';
  renderProjects(projects);

  $('#blogTitle').textContent = sections.blog?.title || 'Blog';
  $('#blogIntro').textContent = sections.blog?.intro || '';
  $('#posts').innerHTML = posts.slice(0, sections.blog?.homeLimit || 3).map(postRow).join('');
  $('#blog').hidden = !posts.length;

  $('#aboutText').textContent = site.about || '';
  $('#skills').innerHTML = (site.skills ?? []).map(s => `<li>${esc(s)}</li>`).join('');
  $('#skills').hidden = !site.skills?.length;
  $('#contactTitle').textContent = sections.contact?.title || 'Contact';
  const links = contactLinks(site);
  $('#contactLinks').innerHTML = links.map(l => `<li><a href="${esc(safeUrl(l.url))}">${esc(l.label)}</a></li>`).join('');
  $('#contact').hidden = !links.length;

  wireTerminal(config);
  addEventListener('hashchange', followAddress);
  followAddress();
  // Sections were empty when the browser first tried to reach an anchor.
  if (/^#(projects|blog|about|contact)$/.test(location.hash)) $(location.hash).scrollIntoView();
} catch (error) {
  $('#name').textContent = 'The site could not load';
  $('#intro').textContent = `${error.message}. Check that config.json is valid JSON and that the site is running from a web server.`;
}
