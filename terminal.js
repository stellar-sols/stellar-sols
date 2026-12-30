// Terminal mode. Loaded the first time someone opens it.
import { $, safeUrl, contactLinks, formatDate, postUrl } from './site.js';

let dialog, screen, input, site, projects, posts;
const past = [];
let place = 0;

// Text is always added as text, never as HTML, because it can contain what the visitor typed.
function print(text = '', style = '') {
  const line = document.createElement('p');
  if (style) line.className = style;
  line.textContent = text;
  screen.append(line);
  return line;
}
function row(name, note, action) {
  const line = print();
  const label = document.createElement(typeof action === 'string' ? 'a' : 'button');
  label.textContent = name;
  if (typeof action === 'string') {
    label.href = action;
    if (/^https?:/.test(action)) { label.target = '_blank'; label.rel = 'noopener noreferrer'; }
  } else {
    label.type = 'button';
    label.addEventListener('click', action);
  }
  line.className = 'row';
  line.append(label, document.createElement('span'));
  line.lastChild.textContent = note;
}

function find(list, key, wanted) {
  const text = wanted.toLowerCase();
  return list[Number(wanted) - 1]
    ?? list.find(item => item.slug === text || item[key].toLowerCase() === text)
    ?? (text && list.find(item => item[key].toLowerCase().includes(text)));
}
function openProject(project) {
  dialog.close();
  if ($('#project')) location.hash = `project-${project.slug}`;
  else location.href = `index.html#project-${project.slug}`;
}

const commands = {
  help: ['Show this list', () => {
    for (const [name, [note, , usage]] of Object.entries(commands)) {
      row(usage ?? name, note, () => (usage ? prompt(`${name} `) : run(name)));
    }
    print('Up and down arrows bring back earlier commands. Tab completes them.', 'dim');
  }],
  about: ['Who is behind this site', () => {
    print([site.author, site.name].filter(Boolean).join(', '), 'loud');
    if (site.motto) print(site.motto);
    if (site.about) print(site.about);
    if (site.skills?.length) print(`Works with: ${site.skills.join(', ')}`);
  }],
  projects: ['List the projects', () => {
    if (!projects.length) print('No projects yet.');
    projects.forEach((p, i) => row(`${i + 1}. ${p.name}`, p.description ?? '', () => openProject(p)));
    if (projects.length) print('Type open 1 to see the first one.', 'dim');
  }],
  open: ['Open a project', wanted => {
    const project = find(projects, 'name', wanted);
    if (project) openProject(project);
    else print(wanted ? `No project matches “${wanted}”. Type projects to see them.` : 'Which one? Try open 1.', 'warn');
  }, 'open <number or name>'],
  blog: ['List the blog posts', () => {
    if (!posts.length) print('No posts yet.');
    posts.forEach((p, i) => row(`${i + 1}. ${p.title}`, formatDate(p.date), postUrl(p)));
    if (posts.length) print('Type read 1 to open the newest one.', 'dim');
  }],
  read: ['Open a blog post', wanted => {
    const post = find(posts, 'title', wanted);
    if (post) location.href = postUrl(post);
    else print(wanted ? `No post matches “${wanted}”. Type blog to see them.` : 'Which one? Try read 1.', 'warn');
  }, 'read <number or title>'],
  contact: ['Ways to get in touch', () => {
    const links = contactLinks(site);
    if (!links.length) print('No contact links yet.');
    links.forEach(link => row(link.label, '', safeUrl(link.url)));
  }],
  crt: ['Turn the screen effect on or off', wanted => {
    const off = wanted ? wanted === 'off' : !dialog.classList.contains('plain');
    dialog.classList.toggle('plain', off);
    print(`Screen effect ${off ? 'off' : 'on'}.`);
  }, 'crt <on or off>'],
  clear: ['Clear the screen', () => screen.replaceChildren()],
  exit: ['Close the terminal', () => dialog.close()]
};
const aliases = { ls: 'projects', whoami: 'about', posts: 'blog', cat: 'read', quit: 'exit', '?': 'help' };

function prompt(text) {
  input.value = text;
  input.focus();
}
function run(text) {
  const line = text.trim();
  print(`> ${line}`, 'typed');
  if (line) {
    past.push(line);
    place = past.length;
    const [first, ...rest] = line.split(/\s+/);
    const name = aliases[first.toLowerCase()] ?? first.toLowerCase();
    if (Object.hasOwn(commands, name)) commands[name][1](rest.join(' '));
    else print(`“${first}” is not a command here. Type help to see the list.`, 'warn');
  }
  screen.scrollTop = screen.scrollHeight;
  if (dialog.open) input.focus();
}

async function build() {
  await new Promise((resolve, reject) => {
    const style = document.createElement('link');
    style.rel = 'stylesheet';
    style.href = 'terminal.css';
    style.onload = resolve;
    style.onerror = () => { style.remove(); reject(new Error('terminal.css did not load')); };
    document.head.append(style);
  });
  dialog = document.createElement('dialog');
  dialog.className = 'terminal';
  dialog.setAttribute('aria-label', 'Terminal');
  dialog.innerHTML = `<div class="tube">
    <div class="screen" role="log" tabindex="0" aria-label="Output"></div>
    <form><label for="terminalInput">&gt;</label><input id="terminalInput" aria-label="Command" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go"></form>
    <div class="keys"></div></div>`;
  document.body.append(dialog);
  screen = $('.screen', dialog);
  input = $('input', dialog);
  for (const name of ['help', 'projects', 'blog', 'contact', 'exit']) {
    const key = document.createElement('button');
    key.type = 'button';
    key.textContent = name;
    key.addEventListener('click', () => run(name));
    $('.keys', dialog).append(key);
  }
  $('form', dialog).addEventListener('submit', event => {
    event.preventDefault();
    const text = input.value;
    input.value = '';
    run(text);
  });
  input.addEventListener('keydown', event => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      place = Math.min(past.length, Math.max(0, place + (event.key === 'ArrowUp' ? -1 : 1)));
      input.value = past[place] ?? '';
    } else if (event.key === 'Tab' && !event.shiftKey && input.value && !input.value.includes(' ')) {
      const matches = Object.keys(commands).filter(name => name.startsWith(input.value.toLowerCase()));
      if (matches.length !== 1 || matches[0] === input.value) return; // let Tab move on
      event.preventDefault();
      input.value = matches[0];
    }
  });
  print(site.name || 'Terminal', 'loud');
  print('Type a command, or choose one below. Start with help.');
}

export async function openTerminal(config) {
  ({ site, projects, posts } = config);
  if (!dialog) await build();
  if (!dialog.open) dialog.showModal();
  input.focus();
}
