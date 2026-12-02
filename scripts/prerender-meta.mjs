#!/usr/bin/env node
/**
 * Runs after `vite build`. The site is a single-page app, so every URL used to
 * get the same <head>: crawlers and link previews (WhatsApp, LinkedIn) that
 * don't run JavaScript saw the home page's title on /hpm or /contact.
 *
 * For each page in src/data/pageMeta.json this writes dist/_routes/<page>.html
 * with that page's own title, description, canonical, social tags, breadcrumb
 * data and a plain-text fallback. public/.htaccess serves those files for the
 * clean URLs (/hpm, /contact, ...) without changing the address bar.
 *
 * It also writes dist/sitemap.xml from the same list, dated to this build.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const { site, pages } = JSON.parse(readFileSync(join(ROOT, 'src/data/pageMeta.json'), 'utf8'));
const template = readFileSync(join(DIST, 'index.html'), 'utf8');

const escape = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function setTag(html, pattern, replacement, label) {
  if (!pattern.test(html)) throw new Error(`prerender-meta: ${label} not found in dist/index.html`);
  return html.replace(pattern, replacement);
}

function render(page) {
  const url = `${site}${page.path}`;
  const title = escape(page.title);
  const desc = escape(page.description);
  let html = template;
  html = setTag(html, /<title>[^<]*<\/title>/, `<title>${title}</title>`, 'title');
  html = setTag(html, /(<meta name="description" content=")[^"]*/, `$1${desc}`, 'description');
  html = setTag(html, /(<meta property="og:title" content=")[^"]*/, `$1${title}`, 'og:title');
  html = setTag(html, /(<meta property="og:description" content=")[^"]*/, `$1${desc}`, 'og:description');
  html = setTag(html, /(<meta property="og:url" content=")[^"]*/, `$1${url}`, 'og:url');
  html = setTag(html, /(<meta name="twitter:title" content=")[^"]*/, `$1${title}`, 'twitter:title');
  html = setTag(html, /(<meta name="twitter:description" content=")[^"]*/, `$1${desc}`, 'twitter:description');
  html = setTag(html, /(<link rel="canonical" href=")[^"]*/, `$1${url}`, 'canonical');
  html = html.replace(/(<link rel="alternate" hreflang="[^"]+" href=")[^"]*/g, `$1${url}`);

  if (page.path !== '/') {
    const crumbs = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${site}/` },
        { '@type': 'ListItem', position: 2, name: page.name, item: url },
      ],
    };
    // Same id the app uses, so the app replaces it rather than adding a second copy.
    html = html.replace('</head>', `  <script type="application/ld+json" id="page-jsonld">${JSON.stringify(crumbs)}</script>\n  </head>`);
  }

  // What a reader without JavaScript (or a crawler that skips it) gets: the
  // page's own heading and summary, and links to every other page.
  const nav = pages.map((p) => `<a href="${p.path}">${escape(p.name)}</a>`).join(' · ');
  const fallback = `<noscript><main style="font:16px/1.6 system-ui,sans-serif;max-width:720px;margin:48px auto;padding:0 20px"><h1>${title}</h1><p>${desc}</p><nav>${nav}</nav><p>Sai Enterprises, SAI ARCADE, Balkampet, Hyderabad 500018 · +91 93121 75513</p></main></noscript>`;
  html = setTag(html, /<div id="root"><\/div>/, `<div id="root"></div>\n    ${fallback}`, 'root');
  return html;
}

mkdirSync(join(DIST, '_routes'), { recursive: true });
for (const page of pages) {
  const out = page.path === '/' ? join(DIST, 'index.html') : join(DIST, '_routes', `${page.path.slice(1)}.html`);
  writeFileSync(out, render(page));
}

const today = new Date().toISOString().slice(0, 10);
const urls = pages.map((p) => {
  const image = p.path === '/'
    ? `\n    <image:image>\n      <image:loc>${site}/og-image.jpg</image:loc>\n      <image:title>Sai Enterprises, Graphic Machinery Suppliers</image:title>\n    </image:image>`
    : '';
  return `  <url>\n    <loc>${site}${p.path}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${p.changefreq}</changefreq>\n    <priority>${p.priority}</priority>${image}\n  </url>`;
});
writeFileSync(
  join(DIST, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n        xmlns:image="http://www.google.com/schemas/sitemap-image/0.9">\n${urls.join('\n')}\n</urlset>\n`,
);

console.log(`prerender-meta: ${pages.length} pages, sitemap dated ${today}`);
