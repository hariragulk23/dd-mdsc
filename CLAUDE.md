# Madrid Specialty Coffee: how we update this site

This repository is the only copy that counts. No zips, no full replacements: change only what was asked, and commit only the files that changed. The Valencia site (repo `Fdd-vlsc`) works the same way.

Hari is not a developer. Explain in plain words, short steps, no jargon.

## The route

1. Hari says what he wants.
2. Start from the newest version: `git switch main && git pull`.
3. Make the change on a branch. Run the checks below.
4. Push the branch and open a pull request. Netlify makes a private preview, `deploy-preview-<number>--madridspecialtycoffee.netlify.app` (Hari opens it with his Netlify login).
5. Show Hari: the preview link, a before/after picture of what changed, and anything he must confirm.
6. Hari says "publish": merge into `main`. Netlify puts it live in about a minute. If he already said "and publish" in the request, merge once the checks pass.
7. Open the live page and confirm the change is there. Tell Hari what changed, with the page address.

`main` is the live site. Never push unfinished work to it.
Put several small requests into one publish.
Be proactive: with each reply, name at most 3 useful next improvements. Do not build them until he says yes.

## Ask first, even if he said "and publish"

- Prices, shipping costs, coffees on sale, anything in `assets/js/products.js`, the cart or `netlify/functions/`.
- Legal pages: `aviso-legal`, `privacidad`, `cookies`, `condiciones-compra`, `envios`, `devoluciones`, `desistir`, and their English versions.
- Promises to customers: delivery times, minimum orders, training, certificates.
- Deleting a page or changing its address.

## Where things are

There is no build step. Each page is one HTML file, edited directly. Netlify publishes this folder.

| To change | Edit |
| --- | --- |
| A Spanish page | `<page>.html` |
| An English page | `en/<page>.html` |
| Styles | `assets/css/` (`style.css` whole site, `shop.css` shop) |
| Shop, prices, cart | `assets/js/products.js`, `assets/js/shop.js`, `netlify/functions/` |
| Create your brand | `crea-tu-marca.html`, its files in `assets/js/` and `assets/css/configurador.css` |
| Header or footer | every page has its own copy: change all of them together |
| Page list for Google and AI | `sitemap.xml`, `llms.txt` |
| Redirects, headers | `netlify.toml` |

A new page also needs: a sitemap line, a Journal card if it is an article, links from at least 3 other pages, its own title, description and sharing image.
If the page exists in both languages, change both.
This folder is public on the web: a new internal file needs a 404 rule in `netlify.toml`.

## Checks

- `python3 tools/check.py`: links, images, titles, Google tags, sitemap, secret keys. Must show `ERR 0`.
- `python3 tools/qa.py tienda madrid`: opens those pages on desktop and phone. `--all` opens every page.
- `python3 tools/qa.py --cart`: compares the cart with the live version. Run it whenever the shop, `style.css` or `shop.css` changes. Never make a real payment.
- Look at the changed page yourself on a phone size before showing it.

## Versions

- `VERSIONS.md` lists each finished round with its save point. Add a line when a round goes live.
- To go back: `git revert -m 1 <commit>` and publish. Never rewrite the history of `main`.

## Content rules

- Do not name or recommend other cafés or competitors (Hari, 28 Dec 2026).
- Before writing an article, check the Valencia site (`Fdd-vlsc`). Do not publish the same topic on both: flat white, cortado, carajillo and bombón belong to Valencia.
- Sources for every fact, listed at the end of the article. Alcohol recipes carry the "+18" notice.
- No invented facts, prices, reviews or promises. Ask Hari when a fact is missing.
- Madrid Specialty Coffee is an online shop. Never say it has a café, shop or roastery in Madrid.
- Do not push "café ecológico" claims until the organic certificate covers roasting.
- No keyword stuffing and no hidden text. One strong page per topic.
- Do not use Higgsfield images. Reuse photos from `assets/images/` or draw simple graphics.
- The site makes no requests to other websites: no outside fonts, scripts or trackers.
- No passwords, keys or private data here. This repository is public. Stripe and other keys live only in Netlify.
- Contact address: hello@spainspecialtycoffee.com.
