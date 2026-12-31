# Zib

Zib is a little salesperson who lives on a website: he walks, fetches products, points, talks and helps people buy.

This repository holds Zib's public website (heyzib.com) and the files other websites load. The source code is kept in a separate, private repository.

A website adds Zib with one line, pasted once just before `</body>`:

```html
<script src="https://heyzib.com/zib.js" data-site="YOUR-ZIB-ID" async></script>
```

## What is where

| Path | What it is |
| --- | --- |
| `index.html`, `make/`, `docs/`, `ig/` | The website: home page, "Make yours" and the docs. `ig/` is the home page under the link on our Instagram. The three folders are written from `index.html` by a script in the source. |
| `privacy/`, `terms/` | The privacy policy and the terms of use. Written from `website/legal/` in the source repository, not edited here. |
| `favicon.*`, `apple-touch-icon.png`, `og.png` | The icon, and the picture shown when the website is shared. |
| `zib.js` | The small loader every website pastes. It never changes. |
| `zib.json` | Tells the loader which version of Zib to load, with its checksum. |
| `zib/<version>/` | Zib himself, one folder per version. The newest and the one before it are kept. |
| `tests/` | Test pages. Not part of the website. |
| `CNAME`, `robots.txt`, `sitemap.xml` | Domain and search-engine settings. |

The files in `zib.js`, `zib.json` and `zib/` are built from the source code. Please don't edit them by hand.
