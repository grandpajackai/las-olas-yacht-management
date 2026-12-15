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
- Jake Marcusky and Nelson Pastor are named on the site and shown with AI headshots. Las Olas still needs to approve the headshots and the bios.
- Do parts, crew wages, and yard bills sit inside the per-foot fee? Crew support was described as referrals, with 24 hours’ notice.

## Idea, not on the site

A stainless and metal detail could be a fifth extra. It is not in `pricing.json` and not in the picker, so the portal will not pick it up until it is a real price.

## Already settled on the page

- One program, not four named tiers. Old `/programs/` addresses redirect to pricing.
- Stated rates $50, $60, and $70, and stated hours 6 and 8, are shown without a draft mark.
- Owners are presented as a captain and a Multi-System Marine Specialist.
- The estimate and the inquiry stay in the browser. Nothing is sent.
- Illustrative yacht photography is labeled as such. There are no testimonials, client counts, license numbers, or insurance claims on the site.
- Every page stays `noindex`. `robots.txt` does not publish a sitemap. Go-live on lasolasym.com does not flip this. Forms still do not deliver. `NOINDEX=0` is the later switch.
- The owner asked that the three package cards not appear on the public site. The estimate calculator remains. The brackets stay in `pricing.json` so that calculator can still price a length.

## Update, 14 December 2026

The public pages now follow the partners’ walkthrough. Customer copy does not say “needs confirmation.” The open points below stay in this note and in “Notes for this conversation.”

What the site now shows, from the decisions for that walkthrough:

- The three per-foot rates are packages under the umbrella name Basic management. Each card lists system-check hours, two washdowns a month, a visit report after each visit in the app, and “Questions? Reach out,” which opens the inquiry form. There is still no phone number or email on the site.
- Shared `pricing.json` inclusion “Three exterior washes” is now “Two washdowns a month.” The $50 package is 6 system-check hours. The $60 package uses 8 hours and the $70 package uses 10 hours. 8 and 10, and “a month” for the washdowns, are working figures. Neither hour count is marked Draft on the package cards. `pricing.json` is unchanged on that point: 10 is still a placeholder in the file, and the question lives in these notes.
- The estimate selects the package from the length, shows it as “Your package,” leads with the monthly total, keeps the per-foot price small, and does not show the length × rate line, the edge-rule sentence, or the other packages. A budgetary line says it is not a final quote, and that Las Olas will call, send a proposal, and ask for a signature when the owner is ready.
- The inquiry form sits under the estimate, with the length, package, and monthly total filled in. “I’m interested in” is a set of checkboxes on that form and on the contact form. The brief is still prepared in the browser. This preview doesn’t send yet. No form service was added.
- Jake Marcusky is shown as Partner and Captain. Nelson Pastor is shown as Partner and Multi-System Marine Specialist. The portraits are the approved AI headshots, cropped to the 4:5 frames. The real uniform photos are not used. Nelson’s introduction is Las Olas’s wording, lightly edited, without the comparison to other firms. Jake’s introduction is the draft from his résumé, with no past yacht or employer names and no private details.
- Service descriptions use the handwritten notes: interior care, exterior detailing, system checks with a basic diagnosis and a report, captain and crew, concierge (trip planning, refueling, scheduling, special events), and a basic hurricane plan based on the insurance contract’s needs. Project management is unchanged. The site still says services outside the package are quoted separately. Captain and crew now reads “Fair, upfront pricing for captain and crew we hand-select ourselves.” That wording still needs Las Olas confirmation.
- The homepage explains the owner app with the features the preview actually has, and says the records are samples. The services page links to that section.

Still open with Las Olas:

- Confirm 8 and 10 system-check hours, and that two washdowns a month is right for every package. The $50 note said “6 system + 2 washdowns” and did not state the period.
- Confirm what the visit report contains, and that sending it in the app is what “info sent” meant.
- Which phone or email “Questions? Reach out” should use.
- Whether the price per foot should stay visible. It is on the page for now.
- Whether the “why the packages differ” explanation should return. The standalone pricing page now redirects to the estimate, which is the only pricing page. That explanation is not on the estimate.
- Jake’s handwritten note for captain and crew reads “Fair captain and crew pricing with our hand-selected crew.” Brandon asked for cleaner wording. The site now says “Fair, upfront pricing for captain and crew we hand-select ourselves.” That wording needs Las Olas confirmation.
- Jake’s introduction is a draft and needs his approval. Nelson’s edited introduction and both portraits need Las Olas approval before anything is public.
- Whether each listed service sits inside a package or stays quoted separately. The site keeps the separate-quote note.
- Whether app access is included while the app is a preview.
- The earlier open points in this file still stand: billing period, bracket cuts, the edge rule, add-on prices, and whether parts, crew wages, and yard bills sit inside the fee.
- How a real submission should reach Las Olas (a form service or email) is a later decision. Nothing paid was connected. The app’s sample inquiries list, if it is built, belongs in the client portal and uses sample data only.
