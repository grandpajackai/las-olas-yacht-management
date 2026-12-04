# Las Olas Yacht Management — review website

Public desktop and mobile design preview: https://grandpajackai.github.io/las-olas-yacht-management/

This static review site uses original editorial copy, a deep teal / ivory / gold visual system, self-hosted fonts, and a scroll-driven yacht journey. It contains the service pages, one basic management program priced per linear foot, a vessel estimate, a journal, and an inquiry brief generator.

## Editing and publishing

- `build.py` generates HTML, metadata, the sitemap, and robots.txt into `docs/`.
- `content.json` holds service copy and the owner placeholders.
- `pricing.json` is the only source for brackets, rates, hours, included care, and demo add-on prices. `build.py` copies it to `docs/pricing.json` for the client portal.
- `journal.json` holds the ownership articles.
- `docs/assets/site.css` and `docs/assets/site.js` contain the visual system and interactions. Edit these files directly; the generator preserves them.
- GitHub Pages publishes `main` → `/docs`. Push regenerated pages after changes.
- `/walkthrough/` is an unlisted meeting guide. It is omitted from the public navigation and footer. Reactions stay in the browser until cleared, and export downloads a file. Nothing is sent.

```sh
python3 build.py
python3 scripts/check-site.py
node --check docs/assets/site.js
node --test tests/pricing-engine.test.mjs tests/copy-audit.test.mjs
npx playwright test
```

Figures marked on the site still need Las Olas to confirm them. The running list is `NEEDS-LAS-OLAS-CONFIRMATION.md`.

The default site URL includes the GitHub repository prefix. To prepare a different domain, set `SITE_URL` when running the generator. `REVIEW_PREVIEW=0` removes the preview's search-engine noindex setting for a confirmed production launch. Public review does not require sign-in; noindex is a search-engine instruction, not access control.

## Review scope

The inquiry form creates a text brief locally and offers download and clipboard actions. It **does not send messages or deliver leads**. Contact delivery, verified business details, final program commitments, and a production privacy policy are still needed for a business launch.

The clean text wordmark follows the supplied brand reference. Illustrative yacht images were created with OpenAI ImageGen for this design and do not depict actual clients, projects, or a company fleet. Cormorant Garamond and DM Sans are self-hosted, with their license files in `docs/assets/`.

No website analytics, advertising trackers, or remote fonts are added. Inquiry details are not stored. The unlisted walkthrough is the one page that keeps notes in the browser, and it does not send them. This repository contains only the website source and public review assets; it excludes the original hosting configuration and unrelated project files.
