# Stark Solutions — portfolio

A static, GitHub Pages-friendly portfolio driven by `config.json`. Only projects listed in `projects` appear. Selecting a project expands its card into a README modal; journal posts open in a dedicated reading view on `journal.html`.

## Run locally

Browsers block many local `fetch()` requests when opening `index.html` as a `file://` URL. Start a small local server from this directory instead:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000` for the portfolio or `http://localhost:8000/journal.html` for the separate journal.

## Configure your identity

Edit `config.json`:

- `site.name`, `site.title`, `site.motto`, `site.description`, `site.githubUsername`
- `assets.primaryLogo`, `assets.wordmark`, `assets.socialAvatar`, `assets.favicon` (the home and journal navigation use `wordmark`, falling back to `primaryLogo`; use `primaryLogo` for larger brand placements)
- `theme.colors` and `theme.fonts`
- `projects` (only these projects are shown)
- `blog.posts` (explicit Markdown post list; rendered on `journal.html`)
- `site.role`, `site.location`, and `site.about` (used for profile and project context)

Example project:

```json
{
  "repo": "YOUR_GITHUB_USERNAME/my-project",
  "name": "My Project",
  "description": "A concise card description.",
  "language": "JavaScript",
  "featured": true,
  "branch": "main"
}
```

The README defaults to `https://raw.githubusercontent.com/OWNER/REPO/main/README.md`. Add `readmeUrl` to override it, or set a specific `branch` for another default branch. The browser must be able to fetch the selected URL; public GitHub raw URLs work without a token. Absolute image URLs are recommended because relative image paths in remote READMEs resolve from this site, not from the repository.

## Add a blog post

Create a Markdown file under `blog/`, then add its metadata to `blog.posts`:

```json
{
  "file": "first-transmission.md",
  "title": "First transmission",
  "date": "2026-12-29",
  "excerpt": "A short preview shown in the journal feed.",
  "category": "BUILD NOTES",
  "slug": "first-transmission"
}
```

Blog files are explicitly listed because a static browser site cannot reliably discover a directory listing. Each post gets a dedicated reading view and shareable `?post=...` URL on `journal.html`. Project README files and journal posts use GitHub-flavored Markdown rendering, including headings, paragraphs, emphasis, links, images, ordered and unordered lists, task lists, blockquotes, horizontal rules, tables, inline code, and fenced syntax-highlightable code blocks. For a fenced block, add a language after the opening backticks (for example, ` ```js `); the renderer marks the language but does not bundle a syntax-coloring theme. HTML is sanitized before display.

Example Markdown:

````markdown
# Main heading
## A subheading

Write **bold**, *italic*, or `inline code`.

```js
const greeting = 'Hello, world!';
console.log(greeting);
```

| Feature | Status |
| --- | --- |
| Markdown | Ready |

- A bullet
- Another bullet
````

## Publish on GitHub Pages

Commit and push this folder’s contents to a GitHub repository. In the repository settings, configure Pages to publish the repository root (or deploy the folder contents as the Pages artifact). Keep `config.json`, `app.js`, `index.html`, `assets/`, and `blog/` together. Use relative asset paths as provided, which work for both user and project Pages sites.

## Notes

- The portfolio is dark-only; the journal is light-only.
- Interface surfaces and controls use square corners for a consistent, restrained look.
- The hero wormhole uses a denser star field, glowing lensing rings, a dark central void, and subtle pointer parallax. It respects reduced-motion preferences.
- Markdown rendering uses `marked` and `DOMPurify` from jsDelivr; an internet connection is required for formatted Markdown. If unavailable, content falls back to escaped plain text.
- Project cards expand into the README modal. The transition honors `prefers-reduced-motion`; project cards and modal controls are keyboard-accessible.
- Rename the starter identity and set your username before publishing.
- The home hero uses a perspective star-tunnel animation to suggest rapid travel through space. It respects the visitor’s reduced-motion preference and runs independently of the rest of the page.