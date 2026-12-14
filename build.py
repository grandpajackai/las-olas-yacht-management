"""Generate crawlable, dependency-free pages for Las Olas Yacht Management."""
from pathlib import Path
import json, html, os, re, hashlib, shutil
from urllib.parse import quote, urlsplit

ROOT = Path(__file__).parent
OUT = ROOT / 'docs'
ORIGIN = os.environ.get('SITE_URL', 'https://grandpajackai.github.io/las-olas-yacht-management').rstrip('/')
BASE_PATH = urlsplit(ORIGIN).path.rstrip('/')
REVIEW_PREVIEW = os.environ.get('REVIEW_PREVIEW', '1') != '0'
ASSET_VERSION = hashlib.sha256(b''.join((OUT / 'assets' / name).read_bytes() for name in ['site.css', 'site.js', 'pricing-engine.js', 'walkthrough.js'])).hexdigest()[:12]
DATA = json.loads((ROOT / 'content.json').read_text())
PRICING = json.loads((ROOT / 'pricing.json').read_text())
SERVICES, OWNERS = DATA['services'], DATA['owners']
ARTICLES = json.loads((ROOT / 'journal.json').read_text())
PAGES = []

def validate_pricing(pricing):
    brackets = pricing['brackets']
    if not brackets:
        raise SystemExit('pricing.json needs at least one bracket')
    for index, bracket in enumerate(brackets):
        if bracket['minFt'] >= bracket['maxFt']:
            raise SystemExit(f"{bracket['id']} has a bad range")
        if not bracket['minInclusive']:
            raise SystemExit(f"{bracket['id']} must include its lower edge")
        if index < len(brackets) - 1:
            nxt = brackets[index + 1]
            if bracket['maxFt'] != nxt['minFt'] or bracket['maxInclusive']:
                raise SystemExit('brackets must meet, and a shared edge belongs to the higher bracket')
        elif not bracket['maxInclusive']:
            raise SystemExit('the top bracket must include its upper edge')
        if not isinstance(bracket['rateCentsPerFoot'], int) or bracket['rateCentsPerFoot'] <= 0:
            raise SystemExit(f"{bracket['id']} rate must be positive integer cents")
        if bracket['hoursStatus'] not in {'stated', 'placeholder'}:
            raise SystemExit(f"{bracket['id']} hoursStatus must be stated or placeholder")
        if not isinstance(bracket['systemCheckHoursPerMonth'], int) or bracket['systemCheckHoursPerMonth'] <= 0:
            raise SystemExit(f"{bracket['id']} hours must be a positive integer")
    ids = [addon['id'] for addon in pricing['addons']]
    if len(ids) != len(set(ids)):
        raise SystemExit('addon ids must be unique')
    for addon in pricing['addons']:
        if addon.get('status') == 'stated':
            raise SystemExit(f"{addon['id']} is still a demo price and cannot be marked stated")
        if not isinstance(addon['rateCentsPerFoot'], int) or addon['rateCentsPerFoot'] <= 0:
            raise SystemExit(f"{addon['id']} rate must be positive integer cents")
    if pricing['priceBasis']['status'] != 'assumption':
        raise SystemExit('the monthly per-foot basis is still an assumption')
    if not pricing['included']:
        raise SystemExit('included services are empty')
    if any(addon['id'] == 'metal' for addon in pricing['addons']):
        raise SystemExit('keep unnamed extras out of pricing.json')

validate_pricing(PRICING)
stale_programs = OUT / 'programs'
if stale_programs.exists():
    shutil.rmtree(stale_programs)
shutil.copyfile(ROOT / 'pricing.json', OUT / 'pricing.json')
SERVICE_META = {
'interior-care': 'Yacht interior care in Fort Lauderdale, from cabin cleaning and linen presentation to guest preparation. Explore a tailored approach with Las Olas.',
'exterior-detailing': 'Yacht detailing in Fort Lauderdale: washdowns, glass care, metal polishing and finish preservation, tailored to your vessel by Las Olas Yacht Management.',
'maintenance': 'Yacht maintenance in Fort Lauderdale with routine systems attention, machinery checks and service coordination. Explore vessel-specific care with Las Olas.',
'project-management': 'Plan your yacht refit or yard period in Fort Lauderdale with clear work scopes, contractor coordination and progress oversight from Las Olas.',
'captain-and-crew': 'Arrange yacht captain and crew support in Fort Lauderdale for local days, deliveries and planned cruising. Explore a tailored scope with Las Olas.',
'concierge': 'Yacht concierge in Fort Lauderdale: provisioning, marina reservations, itineraries and travel coordination, shaped around your plans by Las Olas.',
'hurricane-planning': 'Explore vessel-specific yacht hurricane planning in Fort Lauderdale, with document organization, readiness coordination and relocation arrangements.'}
E = html.escape
ARROW = '<span class="arrow" aria-hidden="true">↗</span>'

def button(label, url, style=''):
    return f'<a class="button {style}" href="{E(url)}">{E(label)}{ARROW}</a>'

def link(label, url):
    return f'<a class="text-link" href="{E(url)}">{E(label)}{ARROW}</a>'

def brand():
    return '<svg class="brand-wave" viewBox="0 0 60 10" fill="none" aria-hidden="true"><path d="M1 5Q15-3 30 5T59 5M8 9Q20 2 32 9T54 9" stroke="currentColor" stroke-width=".8"/></svg><span class="brand-main">LAS OLAS</span><span class="brand-sub">YACHT MANAGEMENT</span>'

def cents_to_short(cents):
    cents = int(cents)
    sign = '-' if cents < 0 else ''
    dollars, rem = divmod(abs(cents), 100)
    if rem == 0:
        return f'{sign}${dollars:,}'
    return f'{sign}${dollars:,}.{rem:02d}'

DRAFT = '<sup class="draft-mark">Draft</sup>'
EDGE_RULE = 'A length on the line steps up. 40 ft takes the middle rate. 60 ft takes the top rate. 80 ft is included.'
BUDGETARY = 'Budgetary estimate, not a final quote. We’ll call you, send a proposal, and you sign when ready.'
PREVIEW_NOTE = 'This preview doesn’t send yet. It prepares a brief in this browser. Nothing is sent.'
DOWNLOAD_ICON = '<svg class="button-icon" viewBox="0 0 24 24" aria-hidden="true" width="18" height="18"><path d="M12 4v10m0 0l-4-4m4 4l4-4M5 19h14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
COPY_ICON = '<svg class="button-icon" viewBox="0 0 24 24" aria-hidden="true" width="18" height="18"><rect x="8" y="8" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5 15V5h10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
NOTES = [
    'Is the per-foot rate billed monthly, or on another period?',
    'Are the working packages 20–under 40 ft, 40–under 60 ft, and 60–80 ft, or 20–40, 40–70, and 70–98?',
    'Does a length on the line step up, and is 80 ft included?',
    'Are 8 system-check hours right for 40–under 60 ft, and 10 for 60–80 ft? Both are working figures. Neither hour count is marked on the package cards.',
    'Are two washdowns a month right for every package? The $50 package note said 2 washdowns. The monthly period is a working figure.',
    'Does a visit report after each visit, in the app, match what should be sent to the owner?',
    'Which phone or email should Questions? Reach out use? The line opens the inquiry form until Las Olas provides one.',
    'What should the add-on prices be?',
    'Is access to the client app included while that app is still a preview?',
    'Do parts, crew wages, and yard bills sit inside the per-foot fee?',
    'Do the services on the services page sit inside a package, or stay quoted separately? The site says services outside the package are quoted separately.',
    'Do Jake and Nelson approve the introductions and the portraits before the site is public?',
]

def draft_ribbon(href):
    return f'<p class="draft-ribbon"><span>Working figures for this conversation. Open items are marked.</span><a href="{href}">Notes for this conversation</a></p>'

def package_includes(bracket):
    hours = int(bracket['systemCheckHoursPerMonth'])
    # 8 and 10 hours are both working figures. The cards do not mark one of
    # them and not the other. pricing.json is unchanged; the notes carry it.
    return f'''<ul class="package-includes">
          <li>{hours} system-check hours a month</li>
          <li>Two washdowns a month</li>
          <li>A visit report sent to the owner after each visit, in the app</li>
          <li><a href="/contact/">Questions? Reach out</a></li>
        </ul>'''

def bracket_cards(anchor=False):
    cards = []
    for bracket in PRICING['brackets']:
        hours = int(bracket['systemCheckHoursPerMonth'])
        cards.append(f'''<article class="bracket-card package-card" data-bracket-id="{E(bracket["id"])}" data-hours="{hours}" data-hours-status="{E(bracket["hoursStatus"])}">
          <p class="package-kicker">Package</p>
          <h3>{E(bracket["label"])}</h3>
          <p class="rate">{cents_to_short(bracket["rateCentsPerFoot"])}<span>per ft</span></p>
          <p class="story">{E(bracket["story"])}</p>
          {package_includes(bracket)}
        </article>''')
    ident = ' id="brackets"' if anchor else ''
    return f'<div class="bracket-grid"{ident}>' + ''.join(cards) + '</div>'

def owner_figure(owner, full=False):
    if full:
        paragraphs = ''.join(f'<p class="owner-bio">{E(paragraph)}</p>' for paragraph in owner.get('bio', []))
        credentials = ''
        if owner.get('credentials'):
            credentials = '<ul class="owner-credentials">' + ''.join(
                f'<li><strong>{E(item["title"])}.</strong> {E(item["detail"])}</li>' for item in owner['credentials']
            ) + '</ul>'
        closing = f'<p class="owner-bio">{E(owner["closing"])}</p>' if owner.get('closing') else ''
        detail = paragraphs + credentials + closing
    else:
        detail = f'<p class="owner-note">{E(owner["short"])}</p>'
    return f'''<figure class="owner-card">
          <img src="{E(owner["portrait"])}" alt="{E(owner["alt"])}" width="{int(owner["width"])}" height="{int(owner["height"])}">
          <figcaption>
            <span class="owner-role">{E(owner["role"])}</span>
            <span class="owner-name">{E(owner["name"])}</span>
            {detail}
          </figcaption>
        </figure>'''

def owner_cards(full=False):
    return ''.join(owner_figure(owner, full) for owner in OWNERS)

def notes_list():
    return '<ol class="open-points">' + ''.join(f'<li>{E(item)}</li>' for item in NOTES) + '</ol>'

def addon_cards():
    cards = []
    for addon in PRICING['addons']:
        name = E(addon['name'])
        cards.append(f'''<article class="addon-card" data-addon-id="{E(addon["id"])}">
          <div class="addon-copy">
            <h3 id="addon-{E(addon["id"])}-name">{name}</h3>
            <p class="addon-rate">{cents_to_short(addon["rateCentsPerFoot"])} per ft, per visit{DRAFT}</p>
            <p>{E(addon["blurb"])}</p>
          </div>
          <div class="addon-actions">
            <button type="button" class="addon-grip" aria-label="Drag {name} onto the estimate"><span aria-hidden="true">⋮⋮</span></button>
            <button type="button" class="addon-minus" aria-label="Remove one {name}" disabled>−</button>
            <span class="addon-qty" data-qty>0</span>
            <button type="button" class="addon-plus" aria-label="Add one {name}">+</button>
          </div>
        </article>''')
    return ''.join(cards)

def nav(current):
    items = [('Services','/services/'),('Pricing','/pricing/'),('Estimate','/estimate/'),('Approach','/about/'),('Journal','/journal/')]
    def links(mobile=False):
        return ''.join(f'<a href="{url}"'+(' aria-current="page"' if current.startswith(url) else '')+f'>{name}</a>' for name,url in items)
    return f'''<a class="skip" href="#main">Skip to content</a><header class="site-header"><div class="wrap"><a class="brand" href="/" aria-label="Las Olas Yacht Management home">{brand()}</a><nav class="desktop-nav" aria-label="Main navigation">{links()}{button('Discuss your yacht','/contact/','outline header-cta')}</nav><button class="menu-toggle" id="menu-toggle" aria-expanded="false" aria-controls="mobile-menu" aria-label="Open navigation"><span></span><span></span></button></div><nav id="mobile-menu" class="mobile-menu" aria-label="Mobile navigation" inert><span class="eyebrow">Your next chapter on the water</span>{links(True)}{button('Discuss your yacht','/contact/','light')}</nav></header><noscript><style>.menu-toggle,.journey-navigation{{display:none!important}}</style><nav class="noscript-nav" aria-label="Navigation without JavaScript">{links()}{button("Discuss your yacht","/contact/")}</nav></noscript>'''

def footer():
    services = ''.join(f'<a href="/services/{s["slug"]}/">{E(s["short"])}</a>' for s in SERVICES)
    program = '<a href="/pricing/">Basic management</a><a href="/pricing/#brackets">Three packages</a><a href="/pricing/#included">What is included</a><a href="/pricing/#system-checks">System checks</a><a href="/estimate/">Vessel estimate</a><a href="/pricing/#notes">Notes for this conversation</a>'
    return f'''<footer class="footer"><div class="wrap"><div class="footer-top"><div class="footer-brand-col"><a class="brand footer-brand" href="/" aria-label="Las Olas Yacht Management home">{brand()}</a><p class="footer-intro">Considered care. Clear communication.<br>More time for the water.</p></div><div class="footer-col"><span class="eyebrow">Yacht services</span>{services}</div><div class="footer-col"><span class="eyebrow">The program</span>{program}</div><div class="footer-col"><span class="eyebrow">Las Olas</span><a href="/about/">Our approach</a><a href="/journal/">The journal</a><a href="/contact/">Discuss your yacht</a><p style="margin-top:25px">Fort Lauderdale, Florida<br>South Florida yacht care</p></div></div><div class="footer-bottom"><span>© 2026 Las Olas Yacht Management. All rights reserved.</span><div class="footer-legal"><a href="/privacy/">Privacy</a><a href="/accessibility/">Accessibility</a><a href="/sitemap/">Sitemap</a></div><span>MADE FOR LIFE ON THE WATER</span></div></div></footer>'''

def cta():
    return f'''<section class="cta-section"><div class="wrap"><div><span class="eyebrow">A conversation is the first step</span><h2>A better way<br>to own the <em>moment.</em></h2><p>Tell us about your yacht. Let’s shape the care around you.</p></div>{button('Let’s discuss your yacht','/contact/')}</div></section>'''

def inner_hero(eyebrow, title, intro, crumbs=None, compact=False):
    bc = '<a href="/">Home</a>'
    for label,url in (crumbs or []):
        bc += '<span aria-hidden="true">/</span>' + (f'<a href="{url}">{E(label)}</a>' if url else f'<span>{E(label)}</span>')
    klass = 'inner-hero compact' if compact else 'inner-hero'
    return f'''<section class="{klass}"><div class="wrap"><nav class="breadcrumb" aria-label="Breadcrumb">{bc}</nav><span class="eyebrow">{E(eyebrow)}</span><h1>{title}</h1><p>{E(intro)}</p></div></section>'''

def page(path, title, desc, body, schema=None, extra_head='', body_class='', crumb_names=None):
    url = ORIGIN + path
    base_schema = {'@context':'https://schema.org','@graph':[
        {'@type':'Organization','@id':ORIGIN+'/#organization','name':'Las Olas Yacht Management','url':ORIGIN+'/'},
        {'@type':'WebSite','@id':ORIGIN+'/#website','name':'Las Olas Yacht Management','url':ORIGIN+'/'},
        {'@type':'WebPage','@id':url+'#webpage','url':url,'name':title,'description':desc,'isPartOf':{'@id':ORIGIN+'/#website'}}]}
    if path != '/':
        segments = path.strip('/').split('/')
        crumbs=[{'@type':'ListItem','position':1,'name':'Home','item':ORIGIN+'/'}]
        for i,seg in enumerate(segments):
            name = crumb_names[i] if crumb_names and i < len(crumb_names) else seg.replace('-',' ').title()
            crumbs.append({'@type':'ListItem','position':i+2,'name':name,'item':ORIGIN+'/'+'/'.join(segments[:i+1])+'/'})
        base_schema['@graph'].append({'@type':'BreadcrumbList','itemListElement':crumbs})
    if schema: base_schema['@graph'].append(schema)
    schema_json = json.dumps(base_schema, separators=(',', ':')).replace('<', chr(92)+'u003c')
    doc = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{E(title)}</title><meta name="description" content="{E(desc)}"><meta name="theme-color" content="#062f35"><link rel="canonical" href="{url}"><link rel="icon" type="image/svg+xml" href="/assets/favicon.svg"><link rel="preload" href="/assets/serif-regular.ttf" as="font" type="font/ttf" crossorigin><link rel="preload" href="/assets/sans-regular.ttf" as="font" type="font/ttf" crossorigin><meta property="og:type" content="website"><meta property="og:site_name" content="Las Olas Yacht Management"><meta property="og:title" content="{E(title)}"><meta property="og:description" content="{E(desc)}"><meta property="og:url" content="{url}"><meta property="og:image" content="{ORIGIN}/assets/ocean-hero.webp"><meta property="og:image:alt" content="Illustrative image of a white motor yacht on teal water, not a client vessel"><meta name="twitter:card" content="summary_large_image"><link rel="stylesheet" href="/assets/site.css">{'<meta name="robots" content="noindex, nofollow">' if path == '/404/' else ''}{extra_head}<script type="application/ld+json">{schema_json}</script><script src="/assets/site.js" defer></script></head><body class="{E(body_class)}">{nav(path)}<main id="main">{body}</main>{footer()}</body></html>'''
    # GitHub project Pages is hosted below a repository path. Keep every local
    # route, image, icon and preload inside that prefix, including the 404 page.
    if BASE_PATH:
        doc = re.sub(r'(\b(?:href|src)=\")/(?!/)', lambda match: match[1] + BASE_PATH + '/', doc)
    for asset in ['site.css', 'site.js', 'pricing-engine.js', 'walkthrough.js']:
        doc = doc.replace('/assets/' + asset + '"', '/assets/' + asset + '?v=' + ASSET_VERSION + '"')
    if REVIEW_PREVIEW and path != '/404/':
        doc = doc.replace('</head>', '<meta name="robots" content="noindex, nofollow"></head>')
    dest=OUT / path.strip('/') / 'index.html'
    dest.parent.mkdir(parents=True,exist_ok=True)
    dest.write_text(doc)
    PAGES.append(path)

def service_cards(feature=False, heading=3):
    cards=''
    descriptions=[
        'Clean the interior, make the beds, clean the bathrooms, and wipe down the windows.',
        'Hatches, drains, and metal cleaning, under and above the rub rail, with cleaning and drying.',
        'System checks, a basic diagnosis, and a report.',
        'Clear coordination for yard periods, repairs, and your next upgrade.',
        'Fair, upfront pricing for captain and crew we hand-select ourselves.',
        'Trip planning, refueling, scheduling, and special events.',
        'A basic hurricane plan based on your insurance contract’s needs.',
    ]
    for i,s in enumerate(SERVICES):
        cards+=f'<a class="service-card" href="/services/{s["slug"]}/"><span class="service-number">0{i+1}</span>{ARROW}<h3>{E(s["short"])}</h3><p>{descriptions[i]}</p></a>'
    if feature:
        cards+=f'''<div class="service-card feature"><img class="feature-image" src="/assets/yacht-detail.webp" alt="Illustrative photograph of a teak deck and seating on a yacht. Not a client vessel." loading="lazy" width="1672" height="941"><div><span class="eyebrow gold">One program</span><h3>Three packages.<br>Every detail considered.</h3><p>Basic management is three packages, priced by the foot. Services outside a package are quoted separately.</p>{link('See the packages','/pricing/#brackets')}</div></div>'''
    return '<div class="service-grid">'+cards.replace('<h3>',f'<h{heading}>').replace('</h3>',f'</h{heading}>')+'</div>'

def articles_grid(heading=3):
    return '<div class="journal-grid">'+''.join(f'''<article class="journal-card"><span class="eyebrow">{E(a['category'])} &nbsp; / &nbsp; {E(a['readTime'])}</span><h{heading}><a href="/journal/{a['slug']}/">{E(a['title'])}</a></h{heading}><p>{E(a['excerpt'])}</p>{link('Read the story','/journal/'+a['slug']+'/')}</article>''' for a in ARTICLES)+'</div>'

def process():
    return '''<section class="content-section subtle"><div class="wrap"><span class="eyebrow">Simple, from the start</span><h2 style="margin-top:20px">A clear course <em>forward.</em></h2><div class="process-grid"><div class="process-item"><span class="eyebrow gold">01 / Understand</span><h3>Begin with your yacht.</h3><p>Share the vessel, its home berth, your plans, and the support you value most.</p></div><div class="process-item"><span class="eyebrow gold">02 / Define</span><h3>Make the details clear.</h3><p>Agree on the services, schedule, responsibilities, and communication that fit your ownership.</p></div><div class="process-item"><span class="eyebrow gold">03 / Coordinate</span><h3>Bring the plan to life.</h3><p>Connect the work and the people, with useful updates and decisions brought into focus.</p></div></div></div></section>'''

hero='''<section class="hero"><img class="hero-image" src="/assets/ocean-hero.webp" alt="Illustrative photograph of a white motor yacht on the ocean, created for this design. Not a client vessel." width="1672" height="941" fetchpriority="high"><div class="hero-shade"></div><div class="wrap"><span class="eyebrow gold">Fort Lauderdale &nbsp; · &nbsp; South Florida</span><h1>The art of<br><em>effortless</em><br>ownership.</h1><p class="hero-description">Owned by a captain and a Multi-Marine Specialist.<br>Three packages, priced to the yacht in front of you.</p><div class="hero-actions">'''+button('Estimate your yacht','/estimate/','light')+link('See pricing','/pricing/')+'''</div></div><div class="hero-bottom"><a href="#owners" class="scroll-cue">SCROLL TO THE OWNERS</a><span class="hero-aside"><span class="hero-note">Jake Marcusky and Nelson Pastor.</span><span class="hero-caption">Illustrative imagery</span></span></div></section>'''
ribbon='<div class="service-ribbon"><div class="wrap">'+''.join('<span>'+E(label)+'</span>'+('<b aria-hidden="true">·</b>' if i<4 else '') for i,label in enumerate(['CAPTAIN & SPECIALIST','BASIC MANAGEMENT','THREE PACKAGES','FORT LAUDERDALE','SOUTH FLORIDA']))+'</div></div>'
intro='''<section class="wrap intro"><div class="reveal"><span class="eyebrow">01 / A more considered approach</span><h2>Your time belongs<br>on the <em>water.</em></h2></div><div class="intro-copy reveal"><p>A yacht should open up your world. The maintenance, planning, and countless details behind it deserve a clear, considered approach.</p><p>Las Olas is owned by a captain and a Multi-Marine Specialist. Basic management is one program in three packages, priced to the yacht.</p>'''+link('Discover our approach','/about/')+'''</div></section>'''
services_home='''<section class="services-section"><div class="wrap"><div class="section-head reveal"><div><span class="eyebrow">03 / The details, taken care of</span><h2>One yacht.<br><em>Every consideration.</em></h2></div>'''+link('All yacht services','/services/')+'''</div>'''+service_cards(True)+'''</div></section>'''
journey='''<section class="journey" id="journey" aria-label="An interactive journey from dockside to departure"><div class="journey-stage"><svg width="0" height="0" aria-hidden="true"><filter id="water-noise"><feTurbulence type="fractalNoise" baseFrequency=".028 .12" numOctaves="3" seed="4"/><feColorMatrix type="saturate" values="0"/></filter></svg><div class="ocean-grain"></div><div class="compass" aria-hidden="true"><span>N</span></div><div class="boat-scene" aria-hidden="true"><div class="boat-wake"></div><img class="journey-boat" src="/assets/yacht-top.webp" alt="" width="1024" height="1536" loading="lazy"></div><div class="wrap"><span class="eyebrow gold">04 / Follow the journey</span><h2>From dockside<br>to <em>departure.</em></h2><p class="journey-summary">Scroll to set sail. Behind every effortless day on the water is a thoughtful course of care.</p><div class="journey-navigation" aria-label="Stages of yacht care"><button class="journey-step active" data-step="0" aria-pressed="true"><span>01</span>Considered care</button><button class="journey-step" data-step="1" aria-pressed="false"><span>02</span>Clear coordination</button><button class="journey-step" data-step="2" aria-pressed="false"><span>03</span>Time to enjoy</button></div><p id="journey-description" class="journey-description">Routine checks, thoughtful upkeep, and a clear picture of your vessel’s condition.</p></div><span class="journey-coordinates">YOUR YACHT. YOUR HORIZON.</span><div class="journey-progress" aria-hidden="true"><span></span></div></div></section>'''
owners_home=f'''<section class="approach-block owners-band" id="owners"><div class="owner-portraits">{owner_cards()}</div><div class="approach-text"><span class="eyebrow gold">The owners</span><h2>Jake and<br><em>Nelson.</em></h2><p>Jake Marcusky is a Partner and Captain. Nelson Pastor is a Partner and Multi-Marine Specialist. The people who own Las Olas are the people who run the yachts and the people who keep them running.</p><div class="values"><div class="value"><span>01</span><div><h3>Jake Marcusky</h3><p>Captain. Questions about how the yacht is run sit with an owner.</p></div></div><div class="value"><span>02</span><div><h3>Nelson Pastor</h3><p>Multi-Marine Specialist. Questions about how the yacht is kept running sit with an owner.</p></div></div><div class="value"><span>03</span><div><h3>One company.</h3><p>No separate desk between those two kinds of judgment.</p></div></div></div>{link('The full introduction','/about/')}</div></section>'''
pricing_home=f'''<section class="programs-section" id="pricing-preview"><div class="wrap"><div class="section-head"><div><span class="eyebrow">02 / Basic management</span><h2>One program.<br><em>Three packages.</em></h2></div>{link('Read the program','/pricing/')}</div><p class="section-lead">{E(PRICING['program']['summary'])} The monthly fee follows the length of the yacht.</p>{bracket_cards(False)}<div class="mid-cta">{button('Estimate your yacht','/estimate/')}{link('What is included','/pricing/#included')}</div></div></section>'''
journal_home='''<section class="journal-section"><div class="wrap"><div class="section-head reveal"><div><span class="eyebrow">05 / The journal</span><h2>A little perspective.<br><em>A better experience.</em></h2></div>'''+link('Explore the journal','/journal/')+'</div>'+articles_grid()+'</div></section>'
app_features = [
    ('Your plan', 'The basic management estimate priced by length, what is included, and add-ons.'),
    ('Service history', 'Inspections, completed work, and published reports.'),
    ('Requests', 'Send a request, attach a photo, and follow the conversation.'),
    ('Approvals', 'Review an estimate’s scope and amount before deciding.'),
    ('Schedule', 'Upcoming visits.'),
    ('Documents', 'Reports and vessel documents.'),
    ('Notifications', 'Notices for the yacht you have open.'),
    ('Vessels', 'Switch between vessels.'),
]
app_cards = ''.join(f'<article class="app-card"><h3>{E(title)}</h3><p>{E(text)}</p></article>' for title, text in app_features)
app_home = f'''<section class="content-section app-section" id="owner-app"><div class="wrap"><span class="eyebrow">The owner app</span><h2 style="margin-top:18px">Your yacht,<br><em>in your pocket.</em></h2><p class="section-lead">The owner app is a preview with sample records. It shows the plan for your yacht and the work around it. It is not a live account.</p><div class="app-grid">{app_cards}</div><p class="preview-note">Sample vessels and sample records, for this conversation.</p><div class="mid-cta">{button('Open the preview','https://grandpajackai.github.io/las-olas-client-portal/')}{link('See the packages','/pricing/#brackets')}</div></div></section>'''
page('/','Las Olas Yacht Management | Fort Lauderdale','Yacht management in Fort Lauderdale, owned by a captain and a Multi-Marine Specialist. Three packages, priced per foot, with a vessel estimate.',hero+ribbon+owners_home+intro+pricing_home+app_home+services_home+journey+journal_home+cta())

catalog_note='<p class="catalog-note">Basic management includes a set list of care. The services on this page can be discussed, and they are not automatically inside a package. Services outside the package are quoted separately. '+link('See what is included','/pricing/#included')+' '+link('What the owner app does','/#owner-app')+'</p>'
page('/services/','Yacht Management Services in Fort Lauderdale | Las Olas','Explore yacht maintenance, interior and exterior care, project oversight, captain and crew, concierge and hurricane planning with Las Olas Yacht Management.',inner_hero('The details, connected','One yacht.<br><em>Every consideration.</em>','Seven areas of care. One considered approach to your yacht, your schedule, and your next day on the water.',[('Services',None)])+'<section class="content-section"><div class="wrap">'+catalog_note+service_cards(True,heading=2)+'</div></section>'+process()+cta())
for s in SERVICES:
    route='/services/'+s['slug']+'/'
    body=inner_hero(s['eyebrow'],E(s['title']),s['intro'],[('Services','/services/'),(s['short'],None)])
    body+=f'''<section class="content-section"><div class="wrap content-two"><div><span class="eyebrow">A scope shaped around your yacht</span><h2>Thoughtful care.<br><em>Clearly arranged.</em></h2><p>{E(s['body'])}</p><div style="margin-top:30px">{button('Discuss '+s['short'].lower(),'/contact/?interest='+quote(s['short']))}</div></div><div><ul class="scope-list">{''.join('<li>'+E(x)+'</li>' for x in s['items'])}</ul><p class="program-note">This page is care Las Olas can discuss. It is not automatically inside a package. Services outside the package are quoted separately. {link('See what is included','/pricing/#included')}</p></div></div></section>'''
    body+=process()+'<section class="content-section"><div class="wrap"><span class="eyebrow center">A little more clarity</span><h2 class="center" style="margin-top:18px">Your questions, <em>considered.</em></h2><div class="faq-list">'+''.join('<details><summary>'+E(f['q'])+'</summary><p>'+E(f['a'])+'</p></details>' for f in s['faq'])+'</div></div></section>'
    others=[a for a in SERVICES if a['slug']!=s['slug']][:3]
    body+='<section class="content-section subtle"><div class="wrap"><span class="eyebrow">A connected approach</span><h2 style="margin-top:20px;font-size:48px">Care beyond <em>the details.</em></h2><div class="related">'+''.join(f'<a href="/services/{a["slug"]}/">{E(a["short"])} ↗</a>' for a in others)+'</div></div></section>'+cta()
    page(route,s['title']+' | Las Olas',SERVICE_META[s['slug']],body,{'@type':'Service','name':s['title'],'serviceType':s['short'],'description':s['intro'],'provider':{'@id':ORIGIN+'/#organization'},'areaServed':{'@type':'City','name':'Fort Lauderdale'},'url':ORIGIN+route})

def included_label(item):
    name = E(item['name'])
    if item['id'] == 'app':
        return f'<a href="/#owner-app">{name}</a>'
    return name
included_items=''.join(f'<li>{included_label(item)}</li>' for item in PRICING['included'])
check_items=''.join(f'<li>{E(item)}</li>' for item in PRICING['systemCheck']['covers'])
why_items=''.join(f'<div class="process-item"><span class="eyebrow gold">{E(item["label"])}</span><h3>{E(item["storyTitle"])}</h3><p>{E(item["story"])}</p></div>' for item in PRICING['brackets'])
pricing_body=inner_hero('Basic management','One program.<br><em>Three packages.</em>','Basic management, priced by the foot, in three packages. The monthly fee follows the length of the yacht.',[('Pricing',None)],compact=True)
pricing_body+=f'''<section class="content-section tight pricing-copy"><div class="wrap">{draft_ribbon('#notes')}{bracket_cards(True)}<p class="edge-rule">{E(EDGE_RULE)}</p></div></section>'''
pricing_body+=f'''<section class="content-section subtle" id="why-brackets"><div class="wrap"><span class="eyebrow">Why the packages differ</span><h2 style="margin-top:18px">Length is how we count.<br><em>Volume is how we work.</em></h2><p class="why-lead">A longer yacht is not a small boat, stretched. As length grows, the beam widens, decks stack, and the systems multiply. The work follows that volume, and it grows faster than the number on the spec sheet. A flat price per foot would fall behind. The rate steps up so the fee follows the work.</p><div class="process-grid">{why_items}</div></div></section>'''
pricing_body+=f'''<section class="content-section pricing-copy" id="included"><div class="wrap"><span class="eyebrow">In basic management</span><h2 style="margin-top:18px">What the program<br><em>includes.</em></h2><ul class="check-list" style="margin-top:28px;max-width:820px">{included_items}</ul></div></section>'''
pricing_body+=f'''<section class="content-section subtle pricing-copy" id="system-checks"><div class="wrap"><span class="eyebrow">Biweekly</span><h2 style="margin-top:18px">What a system check<br><em>covers.</em></h2><ul class="check-list" style="margin-top:28px;max-width:820px">{check_items}</ul><p class="section-lead">Checks are biweekly. The engines and the generator are started once a month.</p><div class="mid-cta">{button('Estimate a yacht','/estimate/')}{link('Discuss the program','/contact/?interest='+quote('Basic management'))}</div></div></section>'''
pricing_body+=f'''<section class="content-section" id="notes"><div class="wrap"><span class="eyebrow">Notes</span><h2 style="margin-top:18px">Notes for this<br><em>conversation.</em></h2><p class="section-lead">A few questions, asked once.</p>{notes_list()}</div></section>'''
page('/pricing/','Basic Management Pricing | Las Olas Yacht Management','Basic management in three packages, priced per linear foot. See what each package includes, and the points still open with Las Olas.',pricing_body+cta(),{'@type':'Service','name':'Basic management','serviceType':'Yacht management','description':PRICING['program']['summary'],'provider':{'@id':ORIGIN+'/#organization'},'areaServed':{'@type':'City','name':'Fort Lauderdale'},'url':ORIGIN+'/pricing/'})

INTERESTS = [s['short'] for s in SERVICES] + ['Basic management', 'A vessel estimate', 'A tailored combination', 'I would like guidance']

def inquiry_form(form_id, prefix='', on_estimate=False):
    def fid(name):
        return f'{prefix}{name}' if prefix else name
    boxes = []
    for index, label in enumerate(INTERESTS):
        boxes.append(f'<label class="interest-option"><input type="checkbox" id="{fid("interest")}-{index}" name="interest" value="{E(label)}"><span>{E(label)}</span></label>')
    interest = f'<fieldset class="field full interest-field"><legend>I’m interested in *</legend><div class="interest-options">{"".join(boxes)}</div><p class="field-hint" id="{fid("interest-hint")}">Select every service that applies.</p></fieldset>'
    package = ''
    if on_estimate:
        package = f'<div class="field"><label for="{fid("package")}">Selected package</label><input id="{fid("package")}" name="package" readonly></div><div class="field"><label for="{fid("total")}">Monthly estimate</label><input id="{fid("total")}" name="estimate" readonly></div>'
    fields = f'''<div class="field"><label for="{fid("name")}">Full name *</label><input id="{fid("name")}" name="name" autocomplete="name" required maxlength="100"></div><div class="field"><label for="{fid("email")}">Email address *</label><input id="{fid("email")}" name="email" type="email" autocomplete="email" required maxlength="150"></div><div class="field"><label for="{fid("phone")}">Phone number</label><input id="{fid("phone")}" name="phone" type="tel" autocomplete="tel" maxlength="40"></div><div class="field"><label for="{fid("vessel")}">Yacht make / model *</label><input id="{fid("vessel")}" name="vessel" placeholder="e.g. Princess V65" required maxlength="150"></div><div class="field"><label for="{fid("length")}">Vessel length</label><input id="{fid("length")}" name="length" placeholder="e.g. 65 ft" maxlength="40"></div><div class="field"><label for="{fid("location")}">Home berth</label><input id="{fid("location")}" name="location" placeholder="Marina or area" maxlength="150"></div>{package}{interest}<div class="field"><label for="{fid("timing")}">Preferred timing</label><select id="{fid("timing")}" name="timing"><option value="">Select an option</option><option>As soon as available</option><option>Within the next month</option><option>Planning for the season</option><option>Exploring my options</option></select></div><div class="field full"><label for="{fid("message")}">What would you like us to know?</label><textarea id="{fid("message")}" name="message" placeholder="Your plans, current needs, and the details that matter to you." maxlength="4000"></textarea></div>'''
    return f'''<form class="inquiry-form" id="{form_id}">{fields}<div class="form-footer"><p>{E(PREVIEW_NOTE)} <a href="/privacy/" style="text-decoration:underline">Privacy information</a></p><button id="{form_id}-submit" type="submit" class="button" disabled>Prepare my inquiry{ARROW}</button><noscript><p style="margin-top:15px">Enable JavaScript to prepare your downloadable inquiry. No information has been sent.</p></noscript></div><div class="form-result" hidden tabindex="-1" role="status"><h3>Your inquiry brief is ready.</h3><p>{E(PREVIEW_NOTE)}</p><a class="button" data-inquiry-download download="las-olas-yacht-inquiry.txt" href="#">Download inquiry{ARROW}</a><button class="text-link" data-inquiry-copy type="button" style="background:none;border-top:0;border-left:0;border-right:0">Copy details{ARROW}</button></div></form>'''

tries=''.join(f'<button type="button" data-try="{value}">{label}</button>' for value,label in [('28','28 ft'),('45','45 ft'),('70','70 ft'),('90','90 ft')])
payload=json.dumps(PRICING,separators=(',',':')).replace('<','\\u003c')
estimate_body=inner_hero('Vessel estimate','Name the yacht.<br><em>See the month.</em>','Enter a length. The package for that yacht is selected, and the monthly total appears here. Nothing is sent.',[('Estimate',None)],compact=True)
estimate_body += '<section class="content-section tight"><div class="wrap" id="estimate-app">'
estimate_body += f'<script type="application/json" id="pricing-data">{payload}</script>'
estimate_body += '<noscript><p class="catalog-note">The estimate runs in this browser and needs JavaScript. Nothing is sent either way. You can still read the program on the pricing page.</p></noscript>'
estimate_body += draft_ribbon('/pricing/#notes')
estimate_body += '<div class="estimate-stage"><div class="estimate-shell"><div class="estimate-fields">'
estimate_body += '<div class="field"><label for="vessel-name">Vessel name</label><input id="vessel-name" maxlength="80" autocomplete="off" spellcheck="false" autocapitalize="words" placeholder="Your yacht’s name"></div>'
estimate_body += '<div class="field"><label for="vessel-length">Length in feet</label><input id="vessel-length" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="52" aria-describedby="length-hint estimate-message"><p id="length-hint" class="sr-only">Length in feet, up to two decimal places. You can also drag the slider.</p></div>'
estimate_body += '<div class="length-slider"><div class="length-slider-top"><span id="length-slider-label">Length</span><output class="length-readout is-unset" id="length-readout" for="vessel-length-slider">—</output></div>'
estimate_body += '<input id="vessel-length-slider" class="is-unset" type="range" min="15" max="90" step="1" value="52" aria-labelledby="length-slider-label" aria-describedby="length-readout" aria-valuemin="15" aria-valuemax="90" aria-valuenow="52" aria-valuetext="Length not set">'
estimate_body += '<div class="length-scale" aria-hidden="true"><span>15 ft</span><span>20–80</span><span>90 ft</span></div></div>'
estimate_body += f'<div class="length-examples"><span>Try</span>{tries}</div>'
estimate_body += '<div class="system-covers"><h2 style="font-size:clamp(32px,4vw,48px);margin:28px 0 12px">What a system check covers</h2>'
estimate_body += f'<ul class="check-list">{check_items}</ul><p class="section-lead">Checks are biweekly. The engines and the generator are started once a month.</p></div></div>'
estimate_body += '<div class="estimate-result" id="estimate-result"><span class="eyebrow">Basic management</span><h2 id="estimate-heading">Monthly total</h2>'
estimate_body += '<p class="estimate-total is-words" id="estimate-total" data-estimate-total data-estimate-kind="empty">Add a length</p>'
estimate_body += '<p class="estimate-period" id="estimate-period"></p>'
estimate_body += '<p class="estimate-unit" id="estimate-unit"></p>'
estimate_body += f'<p class="budgetary" id="budgetary">{E(BUDGETARY)}</p>'
estimate_body += '<div class="your-package" id="your-package" data-bracket-id="" hidden>'
estimate_body += '<p class="chip-state" id="package-chip">Your package</p>'
estimate_body += '<p class="package-range" id="estimate-bracket" data-estimate-bracket></p>'
estimate_body += '<ul class="package-includes" id="package-includes"><li><span id="estimate-hours" data-estimate-hours></span> <sup class="draft-mark" id="estimate-hours-draft" hidden>Draft</sup></li><li>Two washdowns a month</li><li>A visit report sent to the owner after each visit, in the app</li><li><a href="#estimate-inquiry">Questions? Reach out</a></li></ul></div>'
estimate_body += '<p class="estimate-message" id="estimate-message"></p>'
estimate_body += '<p class="estimate-addons" id="estimate-addons" hidden></p>'
estimate_body += '<ul class="estimate-lines" id="estimate-lines"></ul>'
estimate_body += '<p class="estimate-visit-label" id="estimate-visit-label" hidden>This visit</p>'
estimate_body += '<p class="estimate-visit" id="estimate-visit" data-estimate-visit hidden></p>'
estimate_body += f'<div class="estimate-actions"><button type="button" class="button" id="download-estimate" disabled>Download estimate{DOWNLOAD_ICON}</button><button type="button" class="button outline" id="copy-estimate" disabled>Copy estimate{COPY_ICON}</button></div>'
estimate_body += '<p id="estimate-copy-status" role="status"></p><textarea id="estimate-summary" hidden readonly></textarea></div></div>'
estimate_body += f'<section class="estimate-inquiry" id="estimate-inquiry"><span class="eyebrow">Open a conversation</span><h2>Let’s make more<br>of your <em>time aboard.</em></h2><p class="section-lead">The total above is filled in here, with the package for that length. Leave your name and how to reach you.</p><p class="budgetary">{E(BUDGETARY)}</p><p class="inquiry-recap" id="inquiry-recap">Add a length and the package appears here.</p>{inquiry_form("estimate-inquiry-form", "ei-", True)}</section>'
estimate_body += '<div class="addon-board"><div><h2 style="font-size:clamp(36px,4vw,56px)">Add an extra.</h2><p class="section-lead">Tap a card, use plus and minus, or drag the grip into the estimate. Extras are priced per visit, apart from the monthly fee.</p>'
estimate_body += f'<div id="estimate-available">{addon_cards()}</div></div>'
estimate_body += '<div id="estimate-drop" class="estimate-drop" aria-label="Add-ons on this estimate"><p class="drop-hint" id="drop-hint">Tap a service, or drag its grip here.</p><div id="estimate-selected"></div></div></div></div>'
estimate_body += '<p id="estimate-live" class="sr-only" aria-live="polite"></p>'
estimate_body += '<div class="estimate-dock" inert aria-hidden="true"><span class="dock-name" data-dock-name>Monthly total</span><span class="dock-figures"><strong data-dock-total class="is-words">Add a length</strong><span data-dock-visit hidden></span></span></div>'
estimate_body += link('Notes for this conversation', '/pricing/#notes')
estimate_body += '</div></section>'
page('/estimate/','Vessel Estimate | Las Olas Yacht Management','Enter a vessel length. The matching package and the monthly total appear here, as a budgetary estimate, with an inquiry form underneath. Nothing is sent.',estimate_body+cta(),extra_head='<script src="/assets/pricing-engine.js" defer></script>',body_class='page-estimate')

about_body=inner_hero('The owners','Jake and<br><em>Nelson.</em>','Jake Marcusky is a Partner and Captain. Nelson Pastor is a Partner and Multi-Marine Specialist.',[('Our approach',None)])
about_body+=f'''<section class="content-section"><div class="wrap"><p class="why-lead">You are not hiring a desk that hires a captain later. Seamanship and mechanical judgment sit in the same company, with the people whose names go on the door.</p><div class="owner-grid" style="margin-top:36px">{owner_cards(True)}</div></div></section>'''
about_body+='''<section class="content-section subtle"><div class="wrap"><span class="eyebrow">Why it matters</span><h2 style="margin-top:18px">The work, and the<br><em>ownership, match.</em></h2><div class="process-grid"><div class="process-item"><span class="eyebrow gold">01</span><h3>Jake Marcusky</h3><p>Captain. Questions about how the yacht is run sit with an owner.</p></div><div class="process-item"><span class="eyebrow gold">02</span><h3>Nelson Pastor</h3><p>Multi-Marine Specialist. Questions about how the yacht is kept running sit with an owner.</p></div><div class="process-item"><span class="eyebrow gold">03</span><h3>One company.</h3><p>There is no separate desk between those two kinds of judgment.</p></div></div><div class="mid-cta">'''+button('Estimate your yacht','/estimate/')+link('See the packages','/pricing/#brackets')+'''</div></div></section>'''
page('/about/','Jake Marcusky and Nelson Pastor | Las Olas Yacht Management','Jake Marcusky, Partner and Captain, and Nelson Pastor, Partner and Multi-Marine Specialist, own Las Olas Yacht Management.',about_body+process()+cta())
page('/journal/','The Yacht Ownership Journal | Las Olas','Thoughtful perspectives on yacht ownership, departure preparation and planning a refit. Explore the Las Olas Yacht Management journal.',inner_hero('The journal','A little perspective.<br><em>A better experience.</em>','Practical ideas for a more considered approach to ownership, planning, and time aboard.',[('The journal',None)])+'<section class="journal-section"><div class="wrap">'+articles_grid(heading=2)+'</div></section>'+cta())
for a in ARTICLES:
    route='/journal/'+a['slug']+'/'
    body=inner_hero(a['category']+' / '+a['readTime'],E(a['title']),a['excerpt'],[('The journal','/journal/'),(a['title'],None)])
    body+='<section class="content-section"><article class="wrap article-body"><span class="eyebrow">Las Olas / Ownership perspectives</span>'+''.join('<section><h2>'+E(x['heading'])+'</h2><p>'+E(x['body'])+'</p></section>' for x in a['sections'])+'<div style="margin-top:45px">'+link('Return to the journal','/journal/')+'</div></article></section>'+cta()
    page(route,a['title']+' | The Las Olas Journal',a['excerpt'],body,{'@type':'Article','headline':a['title'],'description':a['excerpt'],'author':{'@id':ORIGIN+'/#organization'},'publisher':{'@id':ORIGIN+'/#organization'},'mainEntityOfPage':ORIGIN+route})

estimate_link=link('Price a yacht first','/estimate/')
form=f'''<section class="content-section"><div class="wrap contact-layout"><div class="contact-info"><span class="eyebrow">Begin with a few details</span><h2>Your yacht.<br>Your plans.<br><em>Our starting point.</em></h2><p>Tell us where your vessel calls home, how you spend time aboard, and the support you have in mind. The more we understand, the more considered the plan can be.</p><div class="mid-cta">{estimate_link}</div><div class="contact-note"><h3>Fort Lauderdale, Florida</h3><p>Yacht care and management shaped for life in South Florida.</p></div><div class="contact-note"><h3>Prepare your inquiry</h3><p>{E(PREVIEW_NOTE)} Direct contact details will be added before public launch.</p></div></div>{inquiry_form('inquiry-form')}</div></section>'''
page('/contact/','Discuss Your Yacht | Las Olas Yacht Management','Prepare an inquiry for Las Olas in Fort Lauderdale, or start with a vessel estimate. The form stays in your browser and does not send.',inner_hero('A conversation is the first step','Let’s make more<br>of your <em>time aboard.</em>','Every thoughtful plan begins with understanding your yacht. Prepare a few details to begin the conversation.',[('Contact',None)])+form)

privacy='''<section class="content-section"><div class="wrap privacy-content"><p>This policy describes the current public review preview of the Las Olas Yacht Management website. It will be updated when direct inquiry delivery or additional services are connected.</p><h2>Information you enter</h2><p>The inquiry form processes the details you enter in your browser to create a downloadable text brief. The form does not transmit those details to Las Olas Yacht Management or save them in browser storage. If you choose Copy details, the brief is placed on your device clipboard. Downloaded files remain under your control.</p><h2>Website hosting</h2><p>This public review website is hosted on GitHub Pages. GitHub may process technical information needed to deliver and secure the website, such as network request information. Anyone with the link can view this preview. See <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" style="text-decoration:underline">GitHub’s privacy statement</a> for information about the hosting provider.</p><h2>Cookies and external resources</h2><p>This website does not add analytics, advertising trackers, or marketing cookies. Fonts and imagery are hosted with the website. The hosting platform may use information necessary to provide access and security.</p><h2>Images and editorial content</h2><p>Yacht photographs are illustrative images created for the site design. They do not depict a represented client vessel, completed project, or company fleet. Journal content provides general ownership planning perspectives.</p><h2>Vessel estimate</h2><p>The vessel estimate runs in your browser. The yacht name, length, and add-ons you enter are not transmitted and are not saved in browser storage. A download or a copy, if you use one, stays on your device. The figure is a budgetary estimate, not a final quote. The inquiry form on that page prepares a brief in the browser and does not send it.</p><h2>Meeting notes</h2><p>The private walkthrough can keep your reactions and notes in this browser so they are still here if you refresh the page. Export downloads a file to your device. Those notes are not transmitted.</p><h2>Questions</h2><p>Business contact information will be provided before public launch. Please avoid submitting sensitive information in this preview.</p></div></section>'''
page('/privacy/','Privacy Information | Las Olas Yacht Management','How the Las Olas review site handles an inquiry, the vessel estimate, hosting, and illustrative imagery.',inner_hero('Clear by design','Privacy <em>information.</em>','How this website preview handles your information.',[('Privacy',None)])+privacy)
access='''<section class="content-section"><div class="wrap privacy-content"><p>We aim to make the Las Olas website comfortable to use with a keyboard, screen reader, or touch device.</p><h2>Navigation and readability</h2><p>The site includes a skip-to-content link, structured headings, descriptive link labels, visible keyboard focus, text alternatives for meaningful images, and responsive layouts that adjust to smaller screens.</p><h2>Motion preferences</h2><p>The homepage yacht journey responds to scrolling. When your device requests reduced motion, the yacht stays still and the stage controls remain available to explore the content.</p><h2>Interactive elements</h2><p>Frequently asked questions use native expandable controls. The vessel estimate accepts keyboard input: type a length, and use the add and remove buttons for extras. Dragging is optional and is not required. Form fields have visible labels, and required information is identified in text. The meeting walkthrough uses labeled choices and a notes field. Those notes stay in the browser and can be downloaded. They are not sent. The inquiry form and the estimate do not send information to a server.</p><h2>Ongoing improvements</h2><p>Accessibility is part of the site’s continuing development. We welcome feedback on barriers encountered when using the site. A direct business contact channel will be added before public launch.</p></div></section>'''
page('/accessibility/','Accessibility | Las Olas Yacht Management','Keyboard use, the vessel estimate, reduced motion, and responsive layout on the Las Olas Yacht Management website.',inner_hero('An experience for everyone','Access, <em>considered.</em>','Our approach to a clear, comfortable website experience.',[('Accessibility',None)])+access)
pricing_target = (BASE_PATH + '/pricing/') if BASE_PATH else '/pricing/'
refresh = f'<meta http-equiv="refresh" content="0;url={pricing_target}">'
# October published these four addresses. Short names and hyphen variants
# are covered too, so an old bookmark still reaches pricing.
moved_pages = [
    ('/programs/', 'This address has moved | Las Olas Yacht Management', 'The former programs address now opens basic management pricing.', ['Moved']),
    ('/programs/essential-care/', 'An earlier care address has moved | Las Olas', 'An earlier care address now opens basic management pricing.', ['Moved', 'Pricing']),
    ('/programs/essential/', 'A short care address has moved | Las Olas', 'A short care address now opens basic management pricing.', ['Moved', 'Pricing']),
    ('/programs/essential-management/', 'A care-management address has moved | Las Olas', 'A care-management address now opens basic management pricing.', ['Moved', 'Pricing']),
    ('/programs/coastal-care/', 'A second care address has moved | Las Olas', 'A second earlier address now opens basic management pricing.', ['Moved', 'Pricing']),
    ('/programs/coastal/', 'A short shore address has moved | Las Olas', 'A short shore address now opens basic management pricing.', ['Moved', 'Pricing']),
    ('/programs/coastal-management/', 'A shore-management address has moved | Las Olas', 'A shore-management address now opens basic management pricing.', ['Moved', 'Pricing']),
    ('/programs/complete-management/', 'A management address has moved | Las Olas', 'A former management address now opens basic management pricing.', ['Moved', 'Pricing']),
    ('/programs/complete/', 'A short management address has moved | Las Olas', 'A short management address now opens basic management pricing.', ['Moved', 'Pricing']),
    ('/programs/complete-care/', 'A full-care address has moved | Las Olas', 'A full-care address now opens basic management pricing.', ['Moved', 'Pricing']),
    ('/programs/sportfish-care/', 'A vessel-care address has moved | Las Olas', 'A former vessel-care address now opens basic management pricing.', ['Moved', 'Pricing']),
    ('/programs/sportfish/', 'A short vessel address has moved | Las Olas', 'A short vessel address now opens basic management pricing.', ['Moved', 'Pricing']),
    ('/programs/sport-fish/', 'A spaced vessel address has moved | Las Olas', 'A spaced vessel address now opens basic management pricing.', ['Moved', 'Pricing']),
    ('/programs/sport-fish-care/', 'A spaced vessel-care address has moved | Las Olas', 'A spaced vessel-care address now opens basic management pricing.', ['Moved', 'Pricing']),
]
for moved_path, moved_title, moved_desc, moved_names in moved_pages:
    moved_body = inner_hero('Moved', 'This page<br><em>has moved.</em>', 'Basic management now lives on one pricing page.', [('Pricing', '/pricing/')], compact=True)
    moved_body += '<div class="wrap content-section">' + button('Continue to pricing', '/pricing/') + '</div>'
    page(moved_path, moved_title, moved_desc, moved_body, extra_head=refresh, crumb_names=moved_names)

def walk_open(label, url):
    return f'<a class="button walk-open" href="{E(url)}" target="_blank" rel="noopener noreferrer">{E(label)}{ARROW}</a>'

WALK_STEPS = [
    {
        'id': 'welcome',
        'num': '01',
        'title': 'Welcome',
        'why': 'So either of you can move through this without a guide.',
        'body': 'This is Las Olas, gathered in one place: the program, an estimate for your yacht, the owners, and the app. Open a step, mark Love it, Change, or Question, and leave a note if you wish. Your notes stay in this browser until you export them.',
        'links': [('/', 'Open the site')],
        'image': 'welcome.webp',
        'alt': 'The Las Olas homepage, with a yacht on the water.',
    },
    {
        'id': 'pricing',
        'num': '02',
        'title': 'Three packages, priced by the foot',
        'why': 'The fee follows the yacht.',
        'body': 'Basic management is one program in three packages: $50, $60, and $70 per foot. Each package lists the system-check hours, the washdowns, and a visit report sent to the owner.',
        'links': [('/pricing/', 'Open pricing')],
        'image': 'pricing.webp',
        'alt': 'The pricing page, with three packages.',
    },
    {
        'id': 'estimate',
        'num': '03',
        'title': 'Your yacht, your estimate',
        'why': 'The package for that yacht, and the total, in one place.',
        'body': 'Try it. Open the estimate and enter a 52 ft yacht. The matching package is selected for you. The large number is the monthly total, marked as a budgetary estimate. The inquiry form sits just below. Nothing is sent.',
        'links': [('/estimate/', 'Open the estimate')],
        'image': 'estimate.webp',
        'alt': 'An estimate for a 52-foot yacht, with the package and the monthly total.',
    },
    {
        'id': 'owners',
        'num': '04',
        'title': 'Jake and Nelson',
        'why': 'The people who own the company do the work.',
        'body': 'Jake Marcusky is a Partner and Captain. Nelson Pastor is a Partner and Multi-Marine Specialist. Their photographs and introductions are on the story page. Notes here can’t take a file. Send files to Brandon.',
        'links': [('/about/', 'Open the story')],
        'image': 'about.webp',
        'alt': 'Jake Marcusky and Nelson Pastor on the story page.',
    },
    {
        'id': 'app',
        'num': '05',
        'title': 'The client app',
        'why': 'The same care, visible from your phone.',
        'body': 'The website explains the owner app: your plan, service history, requests, approvals, the schedule, documents, notifications, and switching between vessels. Open the app, choose Yacht owner, then Enter the preview. The vessels and records are samples.',
        'links': [('https://grandpajackai.github.io/las-olas-client-portal/', 'Open the app')],
        'image': 'portal.webp',
        'alt': 'The owner app on Your plan, with sample records for this conversation.',
    },
    {
        'id': 'site',
        'num': '06',
        'title': 'The full website',
        'why': 'The rest of the care, when you want to wander.',
        'body': 'Services is the work around the yacht. The journal is a quieter set of notes on ownership. Open either one.',
        'links': [('/services/', 'Open services'), ('/journal/', 'Open the journal')],
        'image': 'services.webp',
        'alt': 'The services page, covering care around the yacht.',
    },
    {
        'id': 'notes',
        'num': '07',
        'title': 'Notes for this conversation',
        'why': 'What we will confirm together, in plain view.',
        'body': 'A short list: the packages, the monthly basis, hours on larger yachts, and a few practical questions. Figures marked Draft are still open.',
        'links': [('/pricing/#notes', 'Open the notes')],
        'image': 'notes.webp',
        'alt': 'The notes for this conversation, on the pricing page.',
    },
    {
        'id': 'next',
        'num': '08',
        'title': 'What’s next',
        'why': 'A clear close, once this feels right.',
        'body': 'Confirm the working figures in the notes. The estimate is a budgetary number: Las Olas calls, sends a proposal, and you sign when ready. The inquiry form prepares a brief in the browser. It does not send yet.',
        'links': [('/contact/', 'Open a conversation')],
        'image': 'next.webp',
        'alt': 'The page for discussing a yacht.',
    },
]

def walkthrough_page():
    chips = {'welcome': 'Welcome', 'pricing': 'Pricing', 'estimate': 'Estimate', 'owners': 'The owners', 'app': 'The app', 'site': 'The site', 'notes': 'Notes', 'next': 'What’s next'}
    jumps = ''.join(f'<a href="#step-{step["id"]}"><span>{step["num"]}</span> {E(chips[step["id"]])}</a>' for step in WALK_STEPS)
    cards = []
    for index, step in enumerate(WALK_STEPS):
        opens = ''.join(walk_open(label, url) for url, label in step['links'])
        primary = step['links'][0][0]
        loading = 'eager' if index == 0 else 'lazy'
        cards.append(f'''<li class="walk-step" id="step-{step["id"]}" data-step="{step["id"]}">
          <p class="walk-num">{step["num"]}</p>
          <a class="walk-shot" href="{E(primary)}" target="_blank" rel="noopener noreferrer">
            <img src="/assets/walkthrough/{step["image"]}" alt="{E(step["alt"])}" width="960" height="570" loading="{loading}" decoding="async">
          </a>
          <div class="walk-copy">
            <h2>{E(step["title"])}</h2>
            <p class="walk-why"><span class="walk-why-label">Why this matters</span>{E(step["why"])}</p>
            <p>{E(step["body"])}</p>
            <div class="walk-opens">{opens}</div>
            <form class="walk-feedback">
              <fieldset>
                <legend>Your reaction</legend>
                <div class="walk-choices">
                  <label class="walk-choice"><input type="radio" name="reaction-{step["id"]}" value="love"> <span>Love it</span></label>
                  <label class="walk-choice"><input type="radio" name="reaction-{step["id"]}" value="change"> <span>Change</span></label>
                  <label class="walk-choice"><input type="radio" name="reaction-{step["id"]}" value="question"> <span>Question</span></label>
                </div>
              </fieldset>
              <label class="walk-notes-label" for="notes-{step["id"]}">Notes</label>
              <textarea id="notes-{step["id"]}" name="notes" rows="3" maxlength="2000" autocomplete="off" placeholder="A line for this conversation."></textarea>
            </form>
          </div>
        </li>''')
    export_icon = DOWNLOAD_ICON
    hero = f'''<section class="walk-hero"><div class="wrap">
      <span class="eyebrow">For this conversation</span>
      <h1>A walk through <em>Las Olas.</em></h1>
      <p class="walk-lead">Eight steps. Open any page, leave a note, and take your notes with you. Notes can’t take a file. Send files to Brandon.</p>
      <nav class="walk-jump" aria-label="Steps">{jumps}</nav>
      <div class="walk-hero-actions">
        <button type="button" class="button light" data-walk-export>Export my feedback{export_icon}</button>
        <p class="walk-status" id="walk-status" data-walk-status role="status"></p>
      </div>
      <noscript><p class="walk-noscript">Every step can still be opened. Saving notes on this page needs JavaScript.</p></noscript>
    </div></section>'''
    board = f'''<section class="walk-board"><div class="wrap">
      <ol class="walk-steps">{''.join(cards)}</ol>
      <div class="walk-close">
        <p>Your notes stay in this browser. Nothing is sent. Notes can’t take a file. Send files to Brandon.</p>
        <button type="button" class="button" data-walk-export>Export my feedback{export_icon}</button>
        <p class="walk-status" data-walk-status aria-hidden="true"></p>
      </div>
    </div></section>'''
    page('/walkthrough/', 'A Walk Through Las Olas | Yacht Management', 'A private walk through Las Olas: the program, a vessel estimate, the owners, and the owner app. Notes stay in this browser.', hero + board, extra_head='<script src="/assets/walkthrough.js" defer></script>', body_class='page-walkthrough', crumb_names=['Walkthrough'])

walkthrough_page()

sitemap='<section class="content-section"><div class="wrap sitemap-grid"><div><h2>Explore Las Olas</h2>'+''.join(f'<a href="{url}">{label}</a>' for label,url in [('Home','/'),('Our approach','/about/'),('Pricing','/pricing/'),('Vessel estimate','/estimate/'),('The journal','/journal/'),('Contact','/contact/'),('Privacy','/privacy/'),('Accessibility','/accessibility/')])+'</div><div><h2>Yacht services</h2><a href="/services/">All services</a>'+''.join(f'<a href="/services/{s["slug"]}/">{E(s["short"])}</a>' for s in SERVICES)+'</div><div><h2>Basic management</h2><a href="/pricing/">The program</a><a href="/pricing/#brackets">Three packages</a><a href="/pricing/#included">What is included</a><a href="/pricing/#why-brackets">Why the packages differ</a><a href="/pricing/#notes">Notes for this conversation</a><a href="/estimate/">Vessel estimate</a><a href="/pricing.json">Pricing data (JSON)</a></div></div></section>'
page('/sitemap/','Website Sitemap | Las Olas Yacht Management','Find yacht services, basic management pricing, the vessel estimate, and journal articles on the Las Olas website.',inner_hero('Find your course','Explore <em>Las Olas.</em>','A clear view of every page.',[('Sitemap',None)])+sitemap)
page('/404/','Page Not Found | Las Olas Yacht Management','Find your way back to Las Olas Yacht Management.',inner_hero('A different course','Let’s get you<br><em>back to the water.</em>','This page could not be found. Explore our services or return to the homepage.')+'<div class="wrap content-section">'+button('Return home','/')+'</div>')
(OUT/'404.html').write_text((OUT/'404/index.html').read_text())
(OUT/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join('<url><loc>'+ORIGIN+path+'</loc></url>' for path in PAGES if path!='/404/')+'</urlset>')
(OUT/'robots.txt').write_text('User-agent: *\nAllow: /\nDisallow: '+BASE_PATH+'/404/\n')
print(f'Generated {len(PAGES)} pages with unique metadata, schema, and sitemap.')
