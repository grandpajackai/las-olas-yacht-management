# Go live on lasolasym.com

This pull request prepares the site. It does not go live until it is merged, and it should be merged only after the DNS records below are in place. Do not change the repository’s GitHub Pages settings before that merge. Search indexing stays off: every page is `noindex`, and `robots.txt` still disallows only `/404/` and does not publish a sitemap. Inquiry forms still prepare a brief in the browser and do not send it.

The built pages use root paths (`/estimate/`, not `/las-olas-yacht-management/estimate/`). Canonical, Open Graph, and sitemap URLs are `https://lasolasym.com/...`. `docs/CNAME` contains `lasolasym.com`. The old `/pricing/` address refreshes to `/estimate/`.

## DNS records at Namecheap

Leave every MX record and every TXT record. Zoho Mail will add those later on this same domain. Do not delete them, and do not delete SPF, DKIM, or DMARC records if any are already present.

Remove only Namecheap’s default parking records:

- CNAME, host `www`, value `parkingpage.namecheap.com`
- URL Redirect, host `@`

Then add these records. GitHub Pages publishes the addresses, and it recommends the AAAA records alongside the A records.

| Type | Host | Value |
| --- | --- | --- |
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| AAAA | @ | 2606:50c0:8000::153 |
| AAAA | @ | 2606:50c0:8001::153 |
| AAAA | @ | 2606:50c0:8002::153 |
| AAAA | @ | 2606:50c0:8003::153 |
| CNAME | www | grandpajackai.github.io |
| CNAME | app | grandpajackai.github.io |

`www` points at `grandpajackai.github.io`, not at `lasolasym.com`, and not at the repository name. GitHub redirects `www.lasolasym.com` to the apex once the apex is the custom domain.

`app` is the future client portal. The marketing site already links to `https://app.lasolasym.com/`. That host will not serve the app until the portal repository claims it with its own CNAME. Add the `app` record when that repository is ready. A subdomain that points at GitHub before a repository claims it can be taken over.

Do not add a wildcard such as `*.lasolasym.com`.

Check after the records propagate:

```sh
dig lasolasym.com +noall +answer -t A
dig lasolasym.com +noall +answer -t AAAA
dig www.lasolasym.com +nostats +nocomments +nocmd
```

The A and AAAA answers should be the eight addresses above. `www` should be a CNAME to `grandpajackai.github.io`.

## GitHub Pages settings

Do this after the merge, in `grandpajackai/las-olas-yacht-management`, Settings, Pages:

1. The publishing source stays the `main` branch, `/docs` folder. This pull request does not change that.
2. Custom domain should read `lasolasym.com`. Merging publishes `docs/CNAME`, which is what sets it. Save it there if the field is empty.
3. Wait until the DNS check succeeds. DNS can take up to 24 hours.
4. Turn on Enforce HTTPS only after GitHub offers it. The certificate can take up to 24 hours. Turning it on before the certificate exists makes the site fail to load.
5. Verify `lasolasym.com` on the GitHub account that owns the repository so another project cannot claim it.

## Order

1. At Namecheap, remove the two parking records named above. Leave MX and TXT records.
2. Add the four A records, the four AAAA records, and the `www` CNAME. Hold the `app` CNAME until the portal repository is ready to claim it.
3. Merge this pull request. That publishes the root-path site and `docs/CNAME`. The previous `https://grandpajackai.github.io/las-olas-yacht-management/` paths stop matching this build.
4. Confirm the custom domain and the DNS check, then Enforce HTTPS.
5. Open `https://lasolasym.com/` and `https://lasolasym.com/estimate/`. Confirm an old `/pricing/` link lands on the estimate, and that the page source still contains `noindex`.

GitHub’s own guidance is to claim the domain on the repository before the DNS records point at GitHub, because an unclaimed domain can be taken over. If the records are already saved, merge promptly and verify the domain.

## Roll back

1. In Pages, turn Enforce HTTPS off if it is on, then remove the custom domain. Or revert the merge, which deletes `docs/CNAME` and restores the repository-path build.
2. At Namecheap, remove the four A records, the four AAAA records, and the `www` CNAME that point at GitHub. Leave MX and TXT records in place.
3. The site returns to `https://grandpajackai.github.io/las-olas-yacht-management/` only after a build with `SITE_BASE=/las-olas-yacht-management` and `SITE_HOST=https://grandpajackai.github.io` is what `main` publishes. Reverting this pull request does that.

## Still the owner’s decision

- `NOINDEX` stays on. Set `NOINDEX=0` and rebuild only when the inquiry form really delivers and the owner wants the site in search results. That one flag removes the meta robots tag and adds `Sitemap: https://lasolasym.com/sitemap.xml` to `robots.txt`. The `/404/` disallow stays.
- Real form delivery is not connected. The forms still create a text brief in the browser.
- Zoho Mail MX and TXT records come later. Add them beside these records. Do not replace the GitHub A, AAAA, or `www` records to make room for mail.
- `https://app.lasolasym.com/` is a placeholder until the client portal is moved and that repository has its own CNAME.
