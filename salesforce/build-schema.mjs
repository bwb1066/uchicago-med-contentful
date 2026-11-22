// Builds the Data Cloud website connector schema from the event catalog in web/lib/tracking.ts.
// Upload the output (salesforce/web-connector-schema.json) when creating the Website connector
// (Data Cloud Setup > Websites & Mobile Apps). Format: Salesforce's example schema,
// https://cdn.c360a.salesforce.com/cdp/schemas/260/web-connector-schema.json (vendored here).
// Run: npm run sf-schema   (Node >= 22.18 imports the .ts directly)
import fs from 'node:fs';
import { COMMON_FIELDS, EVENTS } from '../web/lib/tracking.ts';

const here = new URL('.', import.meta.url);
const example = JSON.parse(fs.readFileSync(new URL('salesforce-example-schema.json', here), 'utf8'));

// Standard records the SDK itself sends: anonymous/known identity, email contact point, consent changes.
const STANDARD = ['identity', 'contactPointEmail', 'consentLog'];

const field = (developerName, dataType = 'Text', extra = {}) => ({
  masterLabel: developerName, developerName, dataType, isDataRequired: false, ...extra,
});

// Mandatory on every engagement event (filled by the SDK); eventId is the shared primary key.
const BASE = [
  field('category', 'Text', { isDataRequired: true }),
  field('dateTime', 'DateTime', { isDataRequired: true }),
  field('deviceId', 'Text', { isDataRequired: true }),
  field('eventId', 'Text', { isDataRequired: true, primaryIndexOrder: 1 }),
  field('eventType', 'Text', { isDataRequired: true }),
  field('interactionName', 'Text', { isDataRequired: true }),
  field('sessionId', 'Text', { isDataRequired: true }),
  // auto-populated by the SDK
  field('pageView', 'Number'),
  field('sourceChannel'), field('sourceLocale'), field('sourcePageType'), field('sourceUrl'), field('sourceUrlReferrer'),
];

const engagement = Object.entries(EVENTS).map(([developerName, e]) => {
  const fields = [...BASE];
  for (const [name, type] of Object.entries({ ...COMMON_FIELDS, ...e.fields })) {
    if (fields.some((f) => f.developerName === name)) throw new Error(`${developerName}.${name} collides with a base field`);
    fields.push(field(name, type));
  }
  return { masterLabel: e.label, developerName, category: 'Engagement', externalDataTranFields: fields };
});

const standard = STANDARD.map((name) => {
  const rec = example.records.find((r) => r.developerName === name);
  if (!rec) throw new Error(`${name} missing from the Salesforce example schema`);
  return rec;
});

// Developer names: alphanumeric, start with a letter, <= 40 chars to avoid truncation in data streams.
for (const r of [...engagement, ...standard]) {
  for (const n of [r.developerName, ...r.externalDataTranFields.map((f) => f.developerName)]) {
    if (!/^[A-Za-z][A-Za-z0-9]{0,39}$/.test(n)) throw new Error(`Invalid developer name: ${n}`);
  }
}

const out = new URL('web-connector-schema.json', here);
fs.writeFileSync(out, `${JSON.stringify({ records: [...engagement, ...standard] }, null, 2)}\n`);
console.log(`Wrote ${out.pathname}`);
for (const r of [...engagement, ...standard]) console.log(`  ${r.category.padEnd(10)} ${r.developerName} (${r.externalDataTranFields.length} fields)`);
