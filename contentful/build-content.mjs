#!/usr/bin/env node
/*
 * Transform scraped page data (content/raw) + nav files (reference/) into
 * Contentful entries and an asset list: content/build/{entries,assets}.json.
 * IDs are deterministic so push-content.mjs can be re-run safely.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { parse } from 'node-html-parser';
import { htmlToRichText } from './html-to-rich-text.mjs';
import { LOCATION_TYPES } from './model.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const RAW = path.join(ROOT, 'content/raw');
const OUT = path.join(ROOT, 'content/build');
const ORIGIN = 'https://www.uchicagomedicine.org';
fs.mkdirSync(OUT, { recursive: true });

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const manifest = readJson(path.join(ROOT, 'content/assets/manifest.json'));
const bySource = new Map(manifest.map((m) => [m.sourceUrl, m]));

const hash = (s, n = 10) => crypto.createHash('sha1').update(s).digest('hex').slice(0, n);
const makeId = (prefix, key) => {
  const clean = String(key).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const id = `${prefix}-${clean}`;
  return id.length <= 64 ? id : `${id.slice(0, 52)}-${hash(id)}`;
};
const L = (v) => (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length) ? undefined : { 'en-US': v });
const link = (id, linkType = 'Entry') => ({ sys: { type: 'Link', linkType, id } });
const val = (f) => (typeof f?.value === 'string' ? f.value.trim() : f?.value);

const entries = new Map(); // id -> { contentType, fields }
// Hours etc. arrive as HTML paragraphs; keep one line per paragraph/<br>, no tags.
const htmlLines = (h) => (h || '').replace(/<\/p>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
function entry(contentType, id, fields) {
  const clean = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, L(v)]).filter(([, v]) => v));
  entries.set(id, { id, contentType, fields: clean });
  return link(id);
}

// ---- assets ----
const usedAssets = new Map(); // id -> asset record
function assetFor(src, fallbackAlt = '') {
  if (!src) return null;
  const m = bySource.get(src.split('?')[0]);
  if (!m) return null;
  const id = `img-${hash(m.sourceUrl, 16)}`;
  if (!usedAssets.has(id)) {
    usedAssets.set(id, {
      id, file: m.file, contentType: m.contentType, sourceUrl: m.sourceUrl,
      title: (m.alt || fallbackAlt || m.title).slice(0, 255),
      description: m.alt || fallbackAlt || '',
    });
  }
  return link(id, 'Asset');
}
// Specialty display name -> slug, filled as specialties are created (used by toReplicaQuery)
const specialtySlugs = new Map();

/*
 * The source site's directory links use its Solr params (fq=c_specialties_sm:"X",
 * c_location_types_sm, c_city_s, distance=ZIP). Rewrite them to the replica's
 * own filters (specialty, type, city, near) so menu links actually filter.
 */
function toReplicaQuery(url) {
  if (!/^\/find-a-(physician|location)$/.test(url.pathname)) return url.search;
  const out = new URLSearchParams();
  const fq = url.searchParams.get('fq');
  const m = fq?.match(/^(c_specialties_sm|c_location_types_sm|c_city_s):"?([^"]+)"?$/);
  if (m) {
    const value = m[2].replace(/\+/g, ' ');
    if (m[1] === 'c_specialties_sm') out.set('specialty', specialtySlugs.get(value) || '');
    if (m[1] === 'c_location_types_sm') out.set('type', value);
    if (m[1] === 'c_city_s') out.set('city', value);
  }
  if (url.searchParams.get('distance')) out.set('near', url.searchParams.get('distance'));
  for (const [k, v] of [...out]) if (!v) out.delete(k);
  const q = out.toString();
  return q ? `?${q}` : '';
}

const resolveUrl = (u) => {
  if (/^(mailto|tel):/.test(u)) return u;
  try {
    const url = new URL(u, ORIGIN);
    return url.origin === ORIGIN ? url.pathname + toReplicaQuery(url) + url.hash : url.href;
  } catch { return u; }
};
const rich = (html, alt) => htmlToRichText(html, {
  resolveUrl,
  resolveAsset: (src) => assetFor(src ? new URL(src, ORIGIN).href : null, alt)?.sys.id,
});

// ---- navigation (from extract-site-nav files) ----
// Per-link display hints from the source header data: icon "user" renders as the
// header CTA button (MyChart), styleClass "Comer" as the highlighted eyebrow link.
const NAV_STYLE = new Map();
(function walk(o) {
  if (!o || typeof o !== 'object') return;
  if (o.linkItem?.text && o.linkIcon !== undefined) {
    const icon = o.linkIcon?.targetItem?.value?.value;
    const variant = icon === 'user' ? 'button' : o.styleClass?.value ? 'highlight' : undefined;
    if (icon || variant) NAV_STYLE.set(o.linkItem.text.trim(), { icon, variant });
  }
  Object.values(o).forEach(walk);
})(readJson(path.join(RAW, 'home.json')));

function navFromFile(file, id, name, { skipGroups = [] } = {}) {
  const html = fs.readFileSync(path.join(ROOT, 'reference', file), 'utf8');
  const top = parse(html).querySelector('body > ul');
  let n = 0;
  const walk = (ul, trail) => ul.childNodes.filter((c) => c.rawTagName === 'li').map((li) => {
    const a = li.childNodes.find((c) => c.rawTagName === 'a');
    const label = (a ? a.text : li.childNodes.filter((c) => c.nodeType === 3).map((c) => c.text).join('')).replace(/\s+/g, ' ').trim()
      .replace(/&#x27;/g, "'").replace(/&amp;/g, '&');
    if (skipGroups.includes(label)) return null;
    const sub = li.childNodes.find((c) => c.rawTagName === 'ul');
    n += 1;
    const itemId = makeId('nav', `${id}-${trail}-${n}-${label}`);
    const style = NAV_STYLE.get(label) || {};
    return entry('navItem', itemId, {
      label,
      url: a ? resolveUrl(a.getAttribute('href')) : undefined,
      variant: style.variant,
      icon: style.icon,
      children: sub ? walk(sub, `${trail}${n}.`).filter(Boolean) : undefined,
    });
  }).filter(Boolean);
  return entry('navigation', id, { internalName: name, items: walk(top, '') });
}

// ---- specialties ----
const specialties = new Map(); // slug -> link
const MENU_SPECIALTIES = new Set(['Family Medicine', 'Internal Medicine', 'Pediatrics', 'Hematology and Oncology (Cancer)',
  'Cardiology (Heart Care)', 'Endocrinology', 'Gastroenterology', 'Neurology', 'Neurosurgery',
  'Obstetrics and Gynecology (OB/GYN)', 'Orthopaedic Surgery', 'Otolaryngology (ENT)', 'Transplant', 'Vascular Surgery', 'Primary Care']);
// Search terms per specialty slug: a doctor search that matches no doctor falls back to these specialties.
const CONDITIONS = {
  'hematology-and-oncology': ['cancer', 'oncologist', 'oncology', 'lymphoma', 'non-Hodgkin lymphoma', "non-Hodgkin's lymphoma", 'NHL', 'Hodgkin lymphoma', 'leukemia', 'myeloma', 'multiple myeloma', 'tumor', 'chemotherapy', 'anemia', 'blood cancer', 'blood disorders', 'sickle cell'],
  'gynecologic-oncology': ['ovarian cancer', 'uterine cancer', 'cervical cancer', 'endometrial cancer', 'gynecologic cancer'],
  cardiology: ['heart', 'cardiologist', 'heart attack', 'heart failure', 'AFib', 'atrial fibrillation', 'arrhythmia', 'chest pain', 'high blood pressure', 'hypertension', 'high cholesterol', 'valve disease', 'palpitations'],
  obgyn: ['pregnancy', 'pregnant', 'prenatal care', 'obstetrician', 'gynecologist', 'OB', 'childbirth', 'menopause', 'birth control', 'Pap smear'],
  'primary-care': ['checkup', 'physical', 'annual exam', 'family doctor', 'PCP', 'flu', 'vaccines', 'cold'],
  'family-medicine': ['family doctor', 'checkup', 'physical'],
  pediatrics: ['child', 'children', 'kids', 'baby', 'newborn', 'pediatrician', 'well-child visit'],
  endocrinology: ['diabetes', 'thyroid', 'hormones', 'osteoporosis', 'endocrinologist'],
  gastroenterology: ['colonoscopy', "Crohn's disease", 'colitis', 'IBD', 'IBS', 'acid reflux', 'GERD', 'liver disease', 'stomach pain'],
  neurology: ['stroke', 'migraine', 'headache', 'epilepsy', 'seizures', 'multiple sclerosis', 'MS', "Parkinson's disease", 'dementia', "Alzheimer's", 'neurologist'],
  neurosurgery: ['brain tumor', 'spine surgery', 'aneurysm', 'neurosurgeon'],
  'orthopaedic-surgery': ['knee pain', 'hip replacement', 'knee replacement', 'fracture', 'broken bone', 'ACL', 'shoulder pain', 'sports injury', 'arthritis'],
  otolaryngology: ['ENT', 'sinus', 'sinusitis', 'hearing loss', 'tonsils', 'ear infection', 'sore throat'],
  'vascular-surgery': ['varicose veins', 'aneurysm', 'peripheral artery disease', 'PAD', 'blood clots'],
  transplant: ['kidney transplant', 'liver transplant', 'organ transplant'],
};

function specialty(tag) {
  const name = val(tag.fields?.['Tag Display Name']) || tag.displayName || tag.name;
  const slug = makeId('x', tag.name).slice(2);
  specialtySlugs.set(name, slug);
  if (!specialties.has(slug)) {
    specialties.set(slug, entry('specialty', makeId('spec', slug), {
      name, slug, serviceUrl: tag.fields?.['Service Link']?.url ? resolveUrl(tag.fields['Service Link'].url) : undefined,
      featured: MENU_SPECIALTIES.has(name), conditions: CONDITIONS[slug],
    }));
  }
  return specialties.get(slug);
}

// ---- locations ----
const locationIds = new Map(); // url path -> link
const cities = new Set();
for (const f of fs.readdirSync(path.join(RAW, 'locations')).sort()) {
  const r = readJson(path.join(RAW, 'locations', f)).route.fields;
  const slug = f.replace(/\.json$/, '');
  const name = val(r['Location Title']) || slug;
  const types = (r['Location Types'] || []).map((t) => val(t.fields?.['Tag Display Name'])).filter((t) => LOCATION_TYPES.includes(t));
  const lat = parseFloat(val(r.Latitude)); const lon = parseFloat(val(r.Longitude));
  if (val(r.City)) cities.add(val(r.City));
  const gallery = (r['Location Images'] || []).map((img) => assetFor(img.url, val(img.fields?.Alt) || name)).filter(Boolean);
  const lnk = entry('location', makeId('loc', slug), {
    name,
    slug,
    summary: val(r['Abstract Text']) || val(r['Meta Description']),
    image: assetFor(r['Location Image']?.value?.src, name) || gallery[0],
    gallery,
    locationTypes: types,
    services: (r.Services || []).map(specialty),
    address1: val(r['Address 1']),
    address2: val(r['Address 2']),
    city: val(r.City),
    state: val(r.State),
    zip: val(r['Zip Code']),
    geo: Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : undefined,
    phone: val(r['Phone Number']),
    hours: htmlLines(val(r['Hours of Operation']) || val(r['Location Hours'])),
    body: rich(val(r['Body Content']), name),
  });
  locationIds.set(`/find-a-location/${slug}`, lnk);
}

// ---- physicians ----
const GENDERS = ['Female', 'Male', 'Nonbinary'];
for (const f of fs.readdirSync(path.join(RAW, 'physicians')).sort()) {
  const r = readJson(path.join(RAW, 'physicians', f)).route.fields;
  const slug = f.replace(/\.json$/, '');
  const first = val(r['First Name']); const last = val(r['Last Name']); const deg = val(r.Degrees);
  const name = [first, val(r['Middle Name']), last].filter(Boolean).join(' ') + (deg ? `, ${deg}` : '');
  const loc = (x) => x && locationIds.get(new URL(x.url, ORIGIN).pathname);
  const gender = r.Gender?.fields?.Text?.value;
  entry('physician', makeId('phys', slug), {
    name,
    slug,
    firstName: first,
    lastName: last,
    degrees: deg,
    academicTitle: val(r['Academic Title']),
    photo: assetFor(r['Profile Image']?.value?.src, `${name} headshot`),
    specialties: (r.Specialties || []).map(specialty),
    clinicalInterests: (r['Clinical Interests'] || []).map((t) => val(t.fields?.['Tag Display Name']) || t.name).slice(0, 1000),
    primaryLocation: loc(r['Primary Location']),
    otherLocations: (r['Other Locations'] || []).map(loc).filter(Boolean),
    phone: val(r['Phone Number']),
    acceptingNewPatients: !!val(r['Accepting New Patients']),
    onlineScheduling: !!val(r['Enabled for Online Scheduling']) && !val(r['Disable Online Scheduling']),
    pediatric: !!val(r['Pediatric Physician']),
    gender: GENDERS.includes(gender) ? gender : 'Unspecified',
    languages: (r['Languages Spoken'] || []).map((t) => val(t.fields?.['Tag Display Name']) || t.name),
    bio: rich(val(r.Bio), name),
    medicalEducation: val(r['Medical Education'])?.slice(0, 255),
    residency: val(r.Residency)?.slice(0, 255),
    fellowship: val(r.Fellowship)?.slice(0, 255),
    boardCertifications: (val(r['Board Certifications']) || '').replace(/<[^>]+>/g, '\n').replace(/\n{2,}/g, '\n').trim(),
  });
}

// ---- forms ----
const field = (id, label, name, type, extra = {}) => entry('formField', `field-${id}`, { label, name, type, ...extra });
const physicianSearch = entry('form', 'form-physician-search', {
  internalName: 'Homepage: Find a Doctor', title: 'Find a Doctor', kind: 'physician-search',
  fields: [
    field('doctor-q', 'Search doctors', 'q', 'search', { placeholder: 'Name, specialty or condition' }),
    field('near', 'Located near', 'near', 'text', { placeholder: 'Located near: City or ZIP' }),
  ],
  submitLabel: 'Find', resultsPath: '/find-a-physician', viewAllLabel: 'View All Doctors',
});
const locationSearch = entry('form', 'form-location-search', {
  internalName: 'Homepage: Find a Location', title: 'Find a Location', kind: 'location-search',
  fields: [
    field('location-q', 'Search locations', 'q', 'search', { placeholder: 'Location or specialty' }),
    link('field-near'),
  ],
  submitLabel: 'Find', resultsPath: '/find-a-location', viewAllLabel: 'View All Locations',
});
const physicianFilters = entry('form', 'form-physician-filters', {
  internalName: 'Find a Doctor: filters', title: 'Find a Doctor', kind: 'physician-search',
  fields: [
    field('doctor-q-full', 'Name, specialty or condition', 'q', 'search', { placeholder: 'Name, specialty or condition' }),
    field('specialty', 'Specialty', 'specialty', 'select', { optionsSource: 'specialties' }),
    field('city', 'City', 'city', 'select', { optionsSource: 'cities' }),
    field('online', 'Online scheduling available', 'online', 'checkbox'),
  ],
  submitLabel: 'Search Doctors', resultsPath: '/find-a-physician',
});
const locationFilters = entry('form', 'form-location-filters', {
  internalName: 'Find a Location: filters', title: 'Find a Location', kind: 'location-search',
  fields: [
    field('location-q-full', 'Location or specialty', 'q', 'search', { placeholder: 'Location or specialty' }),
    field('location-type', 'Type of care', 'type', 'select', { optionsSource: 'locationTypes' }),
    link('field-city'),
  ],
  submitLabel: 'Search Locations', resultsPath: '/find-a-location',
});
const newsletter = entry('form', 'form-newsletter', {
  internalName: 'Footer: Newsletter signup', title: 'Sign up for our newsletter', kind: 'submission',
  fields: [field('email', 'Email Address', 'email', 'email', { placeholder: 'Email Address', required: true })],
  submitLabel: 'Subscribe',
  successMessage: 'Thanks for subscribing! Watch your inbox for health tips and news from UChicago Medicine.',
});

const siteSearch = entry('form', 'form-site-search', {
  internalName: 'Header: Site search', title: 'Search', kind: 'site-search',
  fields: [field('site-q', 'Search', 'q', 'search', { placeholder: 'Search' })],
  submitLabel: 'Search', resultsPath: '/search',
});

// ---- personas (demo personalization: ?demo panel switcher / ?persona=<key>) ----
const doc = (slug) => link(makeId('phys', slug));
const loc = (prefix) => {
  const hit = [...locationIds.keys()].find((k) => k.startsWith(`/find-a-location/${prefix}`));
  if (!hit) throw new Error(`persona location not found: ${prefix}`);
  return locationIds.get(hit);
};
const MYCHART = 'https://mychart.uchospitals.edu/mychart/Authentication/Login?';
const step = (key, heading, body, linkLabel, linkUrl) => entry('card', makeId('card-persona', key), {
  heading, body: rich(`<p>${body}</p>`), linkLabel, linkUrl,
});
const PERSONAS = [
  {
    key: 'general', label: 'General', note: 'Default view for every visitor',
    headline: 'Care for every stage of life',
    intro: 'Primary care doctors and convenient locations across Chicagoland and Northwest Indiana.',
    actions: [
      step('general-doctor', 'Find a primary care doctor', 'Build a relationship with a doctor who knows your health history.', 'Search primary care', '/find-a-physician?specialty=primary-care'),
      step('general-location', 'Care close to home', 'Primary care and pediatric offices near where you live and work.', 'Find a location', '/find-a-location?type=Primary%20Care'),
      step('general-mychart', 'Manage your health online', 'Message your care team, see test results and schedule visits in MyChart.', 'Log in to MyChart', MYCHART),
    ],
    physicians: ['linda-boxum', 'pooja-nair', 'kari-tyler', 'amirah-hill'],
    locations: ['uchicago-medicine-south-loop', 'uchicago-medicine-river-east', 'uchicago-medicine-orland-park'],
  },
  {
    key: 'caregiver', label: 'Caregiver', note: 'Caring for a parent or loved one',
    headline: 'Support for you and the person you care for',
    intro: 'Coordinating appointments, medications and specialists for someone you love is a lot. Start with doctors who focus on aging, memory and comfort, and keep their care organized in one place.',
    actions: [
      step('caregiver-geriatrics', 'Care for older adults', 'Geriatric specialists look at the whole person: medications, memory, mobility and everyday function.', 'Explore geriatric care', '/conditions-services/geriatrics/geriatrics-services'),
      step('caregiver-palliative', 'Comfort and support', 'Palliative care adds a layer of support for serious illness, for patients and the families caring for them.', 'Learn about palliative care', '/conditions-services/palliative-care'),
      step('caregiver-mychart', 'Help manage their care online', 'Ask about MyChart proxy access to see a loved one\'s appointments and message their care team.', 'Log in to MyChart', MYCHART),
    ],
    physicians: ['effie-mathew', 'alexandra-nee', 'bhamini-patel', 'abigail-entz'],
    locations: ['uchicago-medicine-senior-care-south-shore', 'uchicago-medicine-duchossois-center-for-advanc', 'uchicago-medicine-kenwood'],
  },
  {
    key: 'cancer', label: 'Cancer patient', note: 'Newly diagnosed or in treatment',
    headline: 'Cancer care built around you',
    intro: 'Meet oncologists who treat your type of cancer, and find a cancer center close to home.',
    actions: [
      step('cancer-care', 'Cancer care at UChicago Medicine', 'Learn about cancer types, treatments and clinical trials.', 'Explore cancer care', '/cancer'),
      step('cancer-doctor', 'Find an oncologist', 'Search hematology and oncology specialists by location and availability.', 'Search oncologists', '/find-a-physician?specialty=hematology-and-oncology'),
      step('cancer-gyn', 'Gynecologic cancers', 'Specialized care for ovarian, uterine, cervical and other gynecologic cancers.', 'Learn about gynecologic cancers', '/cancer/types-treatments/gynecologic-cancers'),
    ],
    physicians: ['irene-ma', 'may-chen', 'alexandra-noveihed', 'gary-altwerger'],
    locations: ['uchicago-medicine-comprehensive-cancer-center-', 'uchicago-medicine-adventhealth-hinsdale-cancer', 'uchicago-medicine-cancer-care-at-silver-cross-'],
  },
  {
    key: 'expecting', label: 'Expecting parent', note: 'Pregnancy, birth and baby\'s first doctor',
    headline: 'From pregnancy to your baby\'s first checkup',
    intro: 'Find an OB/GYN for your pregnancy, a place to deliver, and a pediatrician for after.',
    actions: [
      step('expecting-obgyn', 'Find an OB/GYN', 'Obstetricians and gynecologists for prenatal care, delivery and beyond.', 'Search OB/GYNs', '/find-a-physician?specialty=obgyn'),
      step('expecting-birth', 'Where to deliver', 'Family birth centers in Hyde Park and Harvey.', 'See birth centers', '/find-a-location?q=Family%20Birth%20Center'),
      step('expecting-peds', 'Choose a pediatrician', 'Pick your baby\'s doctor before your due date.', 'Search pediatricians', '/find-a-physician?specialty=pediatrics'),
    ],
    physicians: ['jessica-long', 'christin-hackney', 'karen-bernstein', 'lestella-bivens'],
    locations: ['uchicago-medicine-family-birth-center-hyde-par', 'uchicago-medicine-family-birth-center---harvey', 'uchicago-medicine-dearborn-station'],
  },
  {
    key: 'heart', label: 'Heart health', note: 'Heart disease or risk factors',
    headline: 'Expert heart and vascular care',
    intro: 'Cardiologists for prevention, diagnosis and treatment, at locations across the region.',
    actions: [
      step('heart-care', 'Heart and vascular care', 'Conditions we treat, from high blood pressure to valve disease.', 'Explore heart care', '/conditions-services/heart-vascular'),
      step('heart-doctor', 'Find a cardiologist', 'Search heart specialists by location and online scheduling.', 'Search cardiologists', '/find-a-physician?specialty=cardiology'),
      step('heart-location', 'Heart care near you', 'Cardiology clinics in Chicago, the suburbs and Northwest Indiana.', 'Find a location', '/find-a-location?q=cardiology'),
    ],
    physicians: ['andrew-putnam', 'jay-shah', 'kathleen-drinan', 'manar-jbara'],
    locations: ['uchicago-medicine-center-for-care-and-discover', 'uchicago-medicine-at-methodist-hospital-merril', 'uchicago-medicine-at-prairie-heart-institute'],
  },
  {
    // An AI assistant browsing for someone. Set automatically for automated browsers (Tracking.tsx) or with ?persona=agent.
    key: 'agent', label: 'Personal Agent', note: 'An AI assistant finding care for someone',
    headline: 'Ready for your personal AI agent',
    intro: 'Ask your AI assistant to find care for you. It can search our doctors and locations, compare options and come back with a doctor you can book, using the same information you see here.',
    actions: [
      step('agent-skill', 'Give your agent our find-care skill', 'Instructions an AI agent can follow to search doctors and locations by specialty, condition, city or ZIP.', 'Get the find-care skill', '/skills/find-care/SKILL.md'),
      step('agent-markdown', 'Every page, agent-readable', 'Add .md to any page address for a clean Markdown version, or start from the site index for AI agents.', 'Open the agent index', '/llms.txt'),
      step('agent-book', 'Doctors your agent can book online', 'Filter to doctors who offer online scheduling, so your agent can take you straight to booking.', 'Search online scheduling', '/find-a-physician?online=on'),
    ],
    physicians: ['mariam-mirza', 'kari-tyler', 'kathleen-drinan', 'jessica-long'],
    locations: ['uchicago-medicine-center-for-care-and-discover', 'uchicago-medicine-river-east', 'uchicago-medicine-south-loop'],
  },
];
const personaSpotlight = entry('personaSpotlight', 'persona-spotlight-home', {
  title: 'Recommended for you',
  personas: PERSONAS.map((p) => entry('persona', makeId('persona', p.key), {
    ...p, physicians: p.physicians.map(doc), locations: p.locations.map(loc),
  })),
});

// ---- homepage ----
const home = readJson(path.join(RAW, 'home.json'));
const comps = [];
(function walk(o) { if (o && typeof o === 'object') { if (o.componentName) comps.push(o); Object.values(o).forEach(walk); } })(home);
const heroData = comps.find((c) => c.componentName === 'HomepageHero').fields.data.item;
const slide = heroData.carouselSlides.targetItems[0];
const hero = entry('hero', 'hero-home', {
  headline: slide.headerLink.text,
  headlineUrl: slide.headerLink.url,
  image: assetFor(slide.carouselSlideImage.src, slide.carouselSlideImage.alt),
  ctaLabel: slide.popupLink.text,
  ctaUrl: slide.popupLink.url,
  theme: 'dark',
  searchHeading: 'Find care near you',
  searchForms: [physicianSearch, locationSearch],
});
const spot = comps.filter((c) => c.componentName === 'MultiSpotlight').map((c) => ({ c, item: c.fields?.data?.item })).find((x) => x.item);
const grid = entry('cardGrid', 'grid-home-care', {
  title: val(spot.item.titleText),
  subtitle: val(spot.item.subtitleText),
  columns: '2',
  background: 'gray',
  cards: spot.item.spotlightItems.targetItems.map((s, i) => {
    const l = s.links.targetItems[0];
    return entry('card', `card-home-${i + 1}`, {
      heading: val(s.headingText),
      image: assetFor(s.spotlightImage.src, s.spotlightImage.alt),
      linkLabel: l?.linkItem?.text || val(l?.pageNavigationTitle),
      linkUrl: resolveUrl(l?.linkItem?.url || l?.url?.path || '/'),
    });
  }),
});
const meta = (file) => readJson(path.join(RAW, file)).route.fields;
const hm = meta('home.json');
entry('page', 'page-home', {
  title: 'Home', slug: 'home', seoTitle: val(hm['Meta Title']), seoDescription: val(hm['Meta Description']), sections: [hero, personaSpotlight, grid],
});
const pm = meta('find-a-physician.json');
entry('page', 'page-find-a-physician', {
  title: val(pm['Headline Text']) || 'Find a Doctor', slug: 'find-a-physician',
  seoTitle: val(pm['Meta Title']), seoDescription: val(pm['Meta Description']),
  sections: [entry('directorySearch', 'search-physicians', {
    title: val(pm['Headline Text']) || 'Find a Doctor or Specialist', intro: val(pm['Meta Description']),
    directory: 'physicians', form: physicianFilters, pageSize: 12,
  })],
});
const lm = meta('find-a-location.json');
entry('page', 'page-find-a-location', {
  title: 'Find a Location', slug: 'find-a-location',
  seoTitle: val(lm['Meta Title']), seoDescription: val(lm['Meta Description']),
  sections: [entry('directorySearch', 'search-locations', {
    title: 'Find a Location', intro: val(lm['Meta Description']),
    directory: 'locations', form: locationFilters, pageSize: 12,
  })],
});

entry('page', 'page-search', {
  title: 'Search', slug: 'search', seoTitle: 'Search',
  sections: [entry('directorySearch', 'search-all', {
    title: 'Search Results', directory: 'all', form: siteSearch, pageSize: 6,
  })],
});

// ---- site settings ----
const logo = manifest.find((m) => m.file === 'ucm-logo-horizontal.png');
// Footer order: national Best Hospitals badge, then the regional one
const badges = ['usnwr-badge', 'image-37'].map((k) => manifest.find((m) => m.file.includes(k))).filter(Boolean);
entry('siteSettings', 'site-settings', {
  siteName: 'UChicago Medicine',
  logo: assetFor(logo?.sourceUrl, 'UChicago Medicine'),
  utilityNav: navFromFile('utility-nav.html', 'nav-utility', 'Utility nav'),
  primaryNav: navFromFile('primary-nav.html', 'nav-primary', 'Primary nav (mega menu)'),
  footerNav: navFromFile('footer-nav.html', 'nav-footer', 'Footer nav', { skipGroups: ['Contact'] }),
  appointmentPhone: '1-888-824-0200',
  address: 'The University of Chicago Medicine\n5841 S. Maryland Avenue\nChicago, IL 60637',
  mainPhone: '773-702-1000',
  awardBadges: badges.map((b, i) => assetFor(b.sourceUrl, i ? 'USNWR Regional Hospital Badge' : 'U.S. News & World Report Best Hospitals badge')),
  newsletterForm: newsletter,
  searchForm: siteSearch,
  copyright: '© 2026 The University of Chicago Medical Center. All rights reserved.',
  conciergeSiteKey: 'uchicago-medicine',
  // Data Cloud > Websites & Mobile Apps > "UChicago Medicine Replica" connector script (public, not a secret)
  salesforceBeaconUrl: 'https://cdn.c360a.salesforce.com/beacon/c360a/530f6261-1c77-45d7-8ca2-dc6065bf34fd/scripts/c360a.min.js',
});

const out = [...entries.values()];
fs.writeFileSync(path.join(OUT, 'entries.json'), JSON.stringify(out, null, 1));
fs.writeFileSync(path.join(OUT, 'assets.json'), JSON.stringify([...usedAssets.values()], null, 1));
const counts = out.reduce((a, e) => ({ ...a, [e.contentType]: (a[e.contentType] || 0) + 1 }), {});
console.log(counts);
console.log(`entries: ${out.length}, assets: ${usedAssets.size}, cities: ${cities.size}`);
