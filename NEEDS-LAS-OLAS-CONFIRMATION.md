# Notes still open with Las Olas

The public site keeps one short ribbon on the pricing and estimate pages, a small “Draft” mark only on figures that were not given, and one list of questions. This memo is the internal copy of those questions, plus a few notes that should not ship on the site.

The numbers the site and the client portal should share are in `pricing.json`. `build.py` publishes that same file to `docs/pricing.json`. Do not keep a second price list.

## Current working brackets

| Length on the site | Rate | System-check hours |
| --- | --- | --- |
| 20 ft up to, but not including, 40 ft | $50 per ft | 6 per month, stated |
| 40 ft up to, but not including, 60 ft | $60 per ft | 8 per month, stated |
| 60–80 ft, 80 included | $70 per ft | **10 per month — draft** |

A length on the line steps up: 40 ft uses $60, 60 ft uses $70. Under 20 ft or over 80 ft is a custom quote.

An earlier note described different cuts: **20–40 / 40–70 / 70–98**, with no dollar rates. The site uses the working brackets above. The question is in “Notes for this conversation,” not repeated beside every price.

## Questions for the conversation

- Is the per-foot rate billed monthly, or on another period? The site shows a monthly program fee so a length can become a number. That period was not given.
- Which bracket cuts are final: the working set above, or 20–40 / 40–70 / 70–98?
- Confirm the edge rule (step up at 40 and 60; include 80).
- How many system-check hours for 60–80 ft? 10 is a draft continuation of 6 and 8.
- Are the three exterior washes and two interior cleanings each month? Only bottom cleaning was described as monthly.
- What should extra washes, bottom cleanings, interior cleanings, and wax actually cost? The picker uses draft per-foot, per-visit prices: $8, $12, $7, and $18. A flat fee may be preferred. The estimate shows those extras apart from the monthly program fee, then a separate “this visit” total.
- Is access to the client app included while that app is still a preview?
- Names and photographs for the captain and the mechanic. The site uses the titles only, with the caption “Name and photograph to come.”
- Do parts, crew wages, and yard bills sit inside the per-foot fee? Crew support was described as referrals, with 24 hours’ notice.

## Idea, not on the site

A stainless and metal detail could be a fifth extra. It is not in `pricing.json` and not in the picker, so the portal will not pick it up until it is a real price.

## Already settled on the page

- One program, not four named tiers. Old `/programs/` addresses redirect to pricing.
- Stated rates $50, $60, and $70, and stated hours 6 and 8, are shown without a draft mark.
- Owners are presented as a captain and a mechanic.
- The estimate and the inquiry stay in the browser. Nothing is sent.
- Illustrative yacht photography is labeled as such. There are no testimonials, client counts, license numbers, or insurance claims on the site.
- Every page stays `noindex`. `robots.txt` does not publish a sitemap.
