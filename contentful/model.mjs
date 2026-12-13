/*
 * Content model for the replica: 24 content types (Free plan cap is 25).
 *
 * Each type is { id, name, displayField, description, fields: [...] }.
 * Field helpers return CMA field JSON plus an optional `widget` that
 * push-model.mjs turns into the editor interface.
 */

const SECTION_TYPES = ['hero', 'cardGrid', 'richTextSection', 'accordion', 'tabs', 'carousel',
  'quote', 'video', 'banner', 'formBlock', 'directorySearch', 'personaSpotlight'];

const f = (id, name, type, extra = {}) => ({ id, name, type, localized: false, required: false, validations: [], disabled: false, omitted: false, ...extra });

const symbol = (id, name, opts = {}) => {
  const { options, unique, regexp, widget, ...rest } = opts;
  const validations = [];
  if (options) validations.push({ in: options });
  if (unique) validations.push({ unique: true });
  if (regexp) validations.push({ regexp: { pattern: regexp } });
  return { ...f(id, name, 'Symbol', rest), validations, widget: widget || (options ? 'dropdown' : undefined) };
};
const text = (id, name, opts = {}) => ({ ...f(id, name, 'Text', opts), widget: opts.widget || 'multipleLine' });
const rich = (id, name, opts = {}) => ({
  ...f(id, name, 'RichText', opts),
  validations: [{
    enabledNodeTypes: ['heading-2', 'heading-3', 'heading-4', 'ordered-list', 'unordered-list', 'hr', 'blockquote',
      'embedded-asset-block', 'hyperlink', 'table'],
  }, { enabledMarks: ['bold', 'italic', 'underline'] }],
});
const bool = (id, name, opts = {}) => ({ ...f(id, name, 'Boolean', opts), widget: 'boolean' });
const int = (id, name, opts = {}) => ({ ...f(id, name, 'Integer', opts) });
const date = (id, name, opts = {}) => ({ ...f(id, name, 'Date', opts), widget: 'datePicker' });
const geo = (id, name) => f(id, name, 'Location');
const json = (id, name) => ({ ...f(id, name, 'Object'), widget: 'objectEditor' });
const asset = (id, name, opts = {}) => ({ ...f(id, name, 'Link', { linkType: 'Asset', ...opts }), validations: [{ linkMimetypeGroup: ['image'] }] });
const assets = (id, name) => ({ ...f(id, name, 'Array', { items: { type: 'Link', linkType: 'Asset', validations: [{ linkMimetypeGroup: ['image'] }] } }), widget: 'assetGalleryEditor' });
const ref = (id, name, types, opts = {}) => ({ ...f(id, name, 'Link', { linkType: 'Entry', ...opts }), validations: [{ linkContentType: [].concat(types) }] });
const refs = (id, name, types, opts = {}) => ({
  ...f(id, name, 'Array', { items: { type: 'Link', linkType: 'Entry', validations: [{ linkContentType: [].concat(types) }] }, ...opts }),
  widget: 'entryLinksEditor',
});
const tags = (id, name, opts = {}) => ({ ...f(id, name, 'Array', { items: { type: 'Symbol', validations: opts.options ? [{ in: opts.options }] : [] } }), widget: opts.options ? 'checkbox' : 'tagEditor' });

const slug = (id = 'slug', name = 'Slug') => symbol(id, name, { required: true, unique: true, widget: 'slugEditor' });
const internalName = () => symbol('internalName', 'Internal name', { required: true });
const linkFields = (prefix = 'link') => [symbol(`${prefix}Label`, 'Link label'), symbol(`${prefix}Url`, 'Link URL', { widget: 'urlEditor' })];

export const LOCATION_TYPES = ['Hospital', 'Primary Care', 'Specialty Care', 'Urgent Care', 'Pediatrics', 'Emergency Room', 'Lab'];

export const CONTENT_TYPES = [
  // ---- site chrome ----
  {
    id: 'siteSettings', name: 'Site settings', displayField: 'siteName',
    description: 'Global header/footer config. Exactly one entry.',
    fields: [
      symbol('siteName', 'Site name', { required: true }),
      asset('logo', 'Logo'),
      ref('utilityNav', 'Utility navigation', 'navigation'),
      ref('primaryNav', 'Primary navigation (mega menu)', 'navigation'),
      ref('footerNav', 'Footer navigation', 'navigation'),
      symbol('appointmentPhone', 'Appointment phone'),
      text('address', 'Footer address'),
      symbol('mainPhone', 'Main phone'),
      assets('awardBadges', 'Award badges'),
      ref('newsletterForm', 'Newsletter form', 'form'),
      symbol('copyright', 'Copyright line'),
      ref('searchForm', 'Header search form', 'form'),
      symbol('conciergeSiteKey', 'Brand Chat site key'),
      // Data Cloud > Websites & Mobile Apps > connector > Integration Guide. Empty = tracking off (?demo still shows events).
      symbol('salesforceBeaconUrl', 'Salesforce Interactions SDK beacon URL', { regexp: '^https://\\S+\\.js$' }),
      // Braze > Settings > App Settings > (web app). Empty API key or endpoint = Braze off (?demo still shows calls).
      symbol('brazeApiKey', 'Braze Web SDK API key'),
      symbol('brazeSdkEndpoint', 'Braze SDK endpoint', { regexp: '^sdk\\.[a-z0-9-]+\\.braze\\.(com|eu)$' }),
      // Braze > Settings > Banners Placements. A campaign there sets the `spotlight` property to a persona key.
      symbol('brazeBannerPlacement', 'Braze Banner placement ID ("Recommended for you")'),
    ],
  },
  {
    id: 'navigation', name: 'Navigation', displayField: 'internalName',
    description: 'An ordered menu (utility, primary mega menu, footer).',
    fields: [internalName(), refs('items', 'Items', 'navItem')],
  },
  {
    id: 'navItem', name: 'Nav item', displayField: 'label',
    description: 'A menu link. With children and no URL it is a group heading.',
    fields: [
      symbol('label', 'Label', { required: true }),
      symbol('url', 'URL', { widget: 'urlEditor' }),
      refs('children', 'Children', 'navItem'),
      symbol('variant', 'Display style', { options: ['default', 'button', 'highlight'], defaultValue: { 'en-US': 'default' } }),
      symbol('icon', 'Icon', { options: ['none', 'user', 'monster', 'search'], defaultValue: { 'en-US': 'none' } }),
    ],
  },

  // ---- pages + sections ----
  {
    id: 'page', name: 'Page', displayField: 'title',
    fields: [
      symbol('title', 'Title', { required: true }),
      slug(),
      symbol('seoTitle', 'SEO title'),
      text('seoDescription', 'SEO description'),
      asset('ogImage', 'Social share image'),
      refs('sections', 'Sections', SECTION_TYPES),
    ],
  },
  {
    id: 'hero', name: 'Hero', displayField: 'headline',
    fields: [
      symbol('headline', 'Headline', { required: true }),
      symbol('headlineUrl', 'Headline link', { widget: 'urlEditor' }),
      text('subhead', 'Subhead'),
      asset('image', 'Background image'),
      symbol('ctaLabel', 'CTA label'),
      symbol('ctaUrl', 'CTA URL', { widget: 'urlEditor' }),
      symbol('theme', 'Theme', { options: ['dark', 'light'], defaultValue: { 'en-US': 'dark' } }),
      symbol('searchHeading', 'Search panel heading'),
      refs('searchForms', 'Search panel forms (tabs)', 'form'),
    ],
  },
  {
    id: 'cardGrid', name: 'Card grid', displayField: 'title',
    description: 'Spotlight / promo cards in 2, 3 or 4 columns.',
    fields: [
      symbol('title', 'Title'),
      text('subtitle', 'Subtitle'),
      symbol('columns', 'Columns', { options: ['2', '3', '4'], defaultValue: { 'en-US': '3' } }),
      symbol('background', 'Background', { options: ['white', 'gray'], defaultValue: { 'en-US': 'white' } }),
      refs('cards', 'Cards', 'card'),
    ],
  },
  {
    id: 'card', name: 'Card / item', displayField: 'heading',
    description: 'Shared item for card grids, accordions, tabs and carousels.',
    fields: [
      symbol('heading', 'Heading', { required: true }),
      rich('body', 'Body'),
      asset('image', 'Image'),
      ...linkFields(),
    ],
  },
  {
    id: 'richTextSection', name: 'Rich text section', displayField: 'title',
    fields: [symbol('title', 'Title'), rich('body', 'Body', { required: true })],
  },
  {
    id: 'accordion', name: 'Accordion', displayField: 'title',
    fields: [symbol('title', 'Title'), refs('items', 'Items', 'card')],
  },
  {
    id: 'tabs', name: 'Tabs', displayField: 'title',
    fields: [symbol('title', 'Title'), refs('items', 'Tabs', 'card')],
  },
  {
    id: 'carousel', name: 'Carousel', displayField: 'title',
    fields: [symbol('title', 'Title'), refs('slides', 'Slides', 'card'), bool('autoplay', 'Autoplay')],
  },
  {
    id: 'quote', name: 'Quote', displayField: 'attribution',
    fields: [text('quote', 'Quote', { required: true }), symbol('attribution', 'Attribution'), asset('image', 'Image')],
  },
  {
    id: 'video', name: 'Video', displayField: 'title',
    fields: [symbol('title', 'Title'), symbol('url', 'Video URL (YouTube/Vimeo/MP4)', { required: true, widget: 'urlEditor' }), asset('poster', 'Poster image')],
  },
  {
    id: 'banner', name: 'CTA banner', displayField: 'heading',
    fields: [
      symbol('heading', 'Heading', { required: true }), text('body', 'Body'), asset('image', 'Image'),
      symbol('ctaLabel', 'CTA label'), symbol('ctaUrl', 'CTA URL', { widget: 'urlEditor' }),
      symbol('theme', 'Theme', { options: ['maroon', 'gray', 'white'], defaultValue: { 'en-US': 'maroon' } }),
    ],
  },
  {
    id: 'formBlock', name: 'Form section', displayField: 'title',
    fields: [symbol('title', 'Title'), text('intro', 'Intro'), ref('form', 'Form', 'form', { required: true })],
  },
  {
    id: 'directorySearch', name: 'Directory search', displayField: 'title',
    description: 'Search + results listing over physicians, locations, or everything (site search).',
    fields: [
      symbol('title', 'Title', { required: true }),
      text('intro', 'Intro'),
      symbol('directory', 'Directory', { required: true, options: ['physicians', 'locations', 'all'] }),
      ref('form', 'Search form', 'form'),
      int('pageSize', 'Results per page', { defaultValue: { 'en-US': 12 } }),
    ],
  },

  {
    id: 'personaSpotlight', name: 'Persona spotlight', displayField: 'title',
    description: 'Recommendations that switch with the visitor\'s persona (picked in the ?demo panel or with ?persona=<key>). The "general" persona is what everyone else sees.',
    fields: [symbol('title', 'Eyebrow title'), refs('personas', 'Personas', 'persona')],
  },
  {
    id: 'persona', name: 'Persona', displayField: 'label',
    description: 'An audience the site can personalize for. Key "general" is the default view.',
    fields: [
      symbol('key', 'Key', { required: true, unique: true, regexp: '^[a-z][a-z0-9-]*$' }),
      symbol('label', 'Label', { required: true }),
      symbol('note', 'Demo panel note'),
      symbol('headline', 'Headline', { required: true }),
      text('intro', 'Intro'),
      refs('actions', 'Next steps', 'card'),
      refs('physicians', 'Featured doctors', 'physician'),
      refs('locations', 'Featured locations', 'location'),
    ],
  },

  // ---- forms ----
  {
    id: 'form', name: 'Form', displayField: 'internalName',
    description: 'Search forms (GET to a results page) and submission forms (stored as Form submission entries).',
    fields: [
      internalName(),
      symbol('title', 'Title / tab label'),
      symbol('kind', 'Kind', { required: true, options: ['site-search', 'physician-search', 'location-search', 'submission'] }),
      text('intro', 'Intro'),
      refs('fields', 'Fields', 'formField'),
      symbol('submitLabel', 'Submit button label', { required: true }),
      symbol('resultsPath', 'Results page path (search forms)'),
      symbol('viewAllLabel', 'View-all link label'),
      text('successMessage', 'Success message (submission forms)'),
    ],
  },
  {
    id: 'formField', name: 'Form field', displayField: 'label',
    fields: [
      symbol('label', 'Label', { required: true }),
      symbol('name', 'Name (query/body key)', { required: true, regexp: '^[a-zA-Z][a-zA-Z0-9_]*$' }),
      symbol('type', 'Type', { required: true, options: ['text', 'search', 'email', 'tel', 'textarea', 'select', 'checkbox'] }),
      symbol('placeholder', 'Placeholder'),
      bool('required', 'Required'),
      symbol('optionsSource', 'Options source (select)', { options: ['static', 'specialties', 'locationTypes', 'cities'] }),
      tags('options', 'Static options'),
    ],
  },
  {
    id: 'formSubmission', name: 'Form submission', displayField: 'summary',
    description: 'Written by the site via server action. Do not edit by hand.',
    fields: [
      symbol('summary', 'Summary'),
      ref('form', 'Form', 'form'),
      json('data', 'Submitted data'),
      symbol('sourcePath', 'Submitted from'),
      date('submittedAt', 'Submitted at'),
    ],
  },

  // ---- directory ----
  {
    id: 'specialty', name: 'Specialty', displayField: 'name',
    fields: [
      symbol('name', 'Name', { required: true }),
      slug(),
      symbol('serviceUrl', 'Service page URL', { widget: 'urlEditor' }),
      bool('featured', 'Featured in search filters'),
      // Doctor search falls back to this specialty when a search matches no doctor but matches one of these.
      tags('conditions', 'Conditions treated (search terms)'),
    ],
  },
  {
    id: 'physician', name: 'Physician', displayField: 'name',
    fields: [
      symbol('name', 'Display name', { required: true }),
      slug(),
      symbol('firstName', 'First name'),
      symbol('lastName', 'Last name'),
      symbol('degrees', 'Degrees'),
      symbol('academicTitle', 'Academic title'),
      asset('photo', 'Photo'),
      refs('specialties', 'Specialties', 'specialty'),
      tags('clinicalInterests', 'Clinical interests'),
      ref('primaryLocation', 'Primary location', 'location'),
      refs('otherLocations', 'Other locations', 'location'),
      symbol('phone', 'Phone'),
      bool('acceptingNewPatients', 'Accepting new patients'),
      bool('onlineScheduling', 'Online scheduling available'),
      bool('pediatric', 'Pediatric physician'),
      symbol('gender', 'Gender', { options: ['Female', 'Male', 'Nonbinary', 'Unspecified'] }),
      tags('languages', 'Languages'),
      rich('bio', 'Bio'),
      symbol('medicalEducation', 'Medical education'),
      symbol('residency', 'Residency'),
      symbol('fellowship', 'Fellowship'),
      text('boardCertifications', 'Board certifications'),
    ],
  },
  {
    id: 'location', name: 'Location', displayField: 'name',
    fields: [
      symbol('name', 'Name', { required: true }),
      slug(),
      text('summary', 'Summary'),
      asset('image', 'Main image'),
      assets('gallery', 'Gallery'),
      tags('locationTypes', 'Location types', { options: LOCATION_TYPES }),
      refs('services', 'Services / specialties', 'specialty'),
      symbol('address1', 'Address line 1'),
      symbol('address2', 'Address line 2'),
      symbol('city', 'City'),
      symbol('state', 'State'),
      symbol('zip', 'ZIP'),
      geo('geo', 'Map location'),
      symbol('phone', 'Phone'),
      text('hours', 'Hours'),
      rich('body', 'Body'),
    ],
  },
];
