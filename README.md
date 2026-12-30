# Stellar Solutions

A static portfolio and blog for GitHub Pages. Content comes from `config.json` and the Markdown files in `blog/`. There are no packages to install.

## Preview

With Node 22 or newer:

```bash
npm run dev
```

Open the address it prints, usually `http://localhost:8000`. Drafts are included, and changes appear when you refresh.

## Edit the site

| In `config.json` | Controls |
| --- | --- |
| `site` | Name, motto, introduction, about text, skills, email, GitHub username |
| `site.author` | Your own name, shown as “By …” under the title and at the end of posts |
| `site.social` | LinkedIn, X and other profiles: a username or a full link |
| `site.resume` | A link, or a file in this folder such as `resume.pdf` |
| `site.links` | Extra contact links: `{ "label": "Mastodon", "url": "https://…" }` |
| `sections` | Section headings and introductions; `blog.homeLimit` is the number of posts on the home page |
| `projects` | Projects, in display order |
| `blog.posts` | Optional details for posts in `blog/` |
| `comments` | Comments on posts, off until filled in |
| `assets` | Logo and icon |
| `theme` | Colours and fonts |

Anything left empty (`""` or `[]`) stays off the site.

### Add a repository

```json
{
  "repo": "username/repository",
  "name": "My project",
  "description": "What it does, in one sentence.",
  "category": "Open source",
  "language": "TypeScript",
  "featured": true,
  "art": "orbits"
}
```

Only `repo` is required. The README is loaded from the repository's default branch, including its images; set `branch` to use another one, or `readmeUrl` for a different Markdown file. Set `url` to link to a live site instead of the repository.

`featured` projects get a large panel and a wider segment on the disc. The disc shows up to six projects, featured first; with fewer than four, it adds links to contact, GitHub and the blog.

### Add a post

Put a Markdown file in `blog/` and push it. That is all a post needs. The title comes from the first `# heading`, or the file name; the introduction from the first paragraph; the date from the day the file was first committed.

To set them yourself, start the file with any of these:

```
---
title: What broke when I load-tested the queue
date: 2027-01-15
excerpt: One sentence about what the reader will learn.
category: Build log
draft: true
---
```

You can also list a post in `blog.posts` in `config.json`, which takes priority. The post's link comes from the file name. Set `slug` to choose it, and do not change it after publishing, because it is part of the link people share.

A post with `draft: true` appears only in your preview. The file is still public if your repository is.

The newest post becomes the large feature on the blog page. Older posts are grouped by year, and a topic filter appears once you have four posts in at least two categories. `blog/formatting-guide.md` shows every kind of formatting.

### Artwork

Every post and project gets its own picture, drawn from its slug, so it never changes by itself. To change it, add one of these to the post or project:

- `artSeed`: any word or number. Try a few until you like the result.
- `art`: the kind of picture. Choose from `horizon`, `stack`, `orbits`, `grid`, `burst`, `planet`, `tiles`, `towers` or `branches`.
- `image`: your own picture, with `imageAlt` to describe it.

### Turn on comments

Comments use [giscus](https://giscus.app), which stores them in your repository's Discussions. Visitors sign in with GitHub.

1. In the repository on GitHub, open Settings and turn on Discussions.
2. Install the giscus app from <https://github.com/apps/giscus> for this repository.
3. On <https://giscus.app>, enter the repository and choose the Announcements category.
4. Copy the category name and category ID it shows into `comments` in `config.json`.

Comments stay hidden until all four values are filled in.

### Terminal

Visitors open it with the button on the home page, the link in the footer, or the `` ` `` key. It reads the same `config.json`, so there is nothing to update. Commands are in `terminal.js`.

### Change fonts

Set `theme.fonts.googleFonts` to the part of a Google Fonts URL after `family=`, for example `Inter:wght@400;700&family=Space+Mono`, and name the fonts in `display`, `body` and `mono`.

## Publish

1. Put these files, including the `.github` folder, at the root of the repository.
2. On GitHub, open Settings, then Pages, and set the source to GitHub Actions.
3. Push to `main`. The site, RSS feed and preview images are built and published each time.

For an address like `https://name.github.io`, name the repository `name.github.io`.
