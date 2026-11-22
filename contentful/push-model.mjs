#!/usr/bin/env node
/*
 * Create/update + activate every content type in model.mjs, then its editor interface.
 * Pass 1 drops linkContentType validations (types reference each other before they
 * exist); pass 2 applies the full definitions.
 */
import { cma, upsert, publish } from './cma.mjs';
import { CONTENT_TYPES } from './model.mjs';

const stripLinks = (v = []) => v.filter((x) => !x.linkContentType);
const firstPass = (field) => ({
  ...field,
  validations: stripLinks(field.validations),
  ...(field.items ? { items: { ...field.items, validations: stripLinks(field.items.validations) } } : {}),
});

for (const ct of CONTENT_TYPES) {
  if (await cma('GET', `/content_types/${ct.id}`)) continue;
  const fields = ct.fields.map(({ widget, ...field }) => firstPass(field));
  const saved = await upsert('content_types', ct.id, { name: ct.name, displayField: ct.displayField, fields });
  await publish('content_types', saved);
  console.log(`+ created ${ct.id}`);
}

for (const ct of CONTENT_TYPES) {
  const fields = ct.fields.map(({ widget, ...field }) => field);
  const saved = await upsert('content_types', ct.id, {
    name: ct.name, description: ct.description || '', displayField: ct.displayField, fields,
  });
  await publish('content_types', saved);

  const ei = await cma('GET', `/content_types/${ct.id}/editor_interface`);
  const controls = ct.fields.map((field) => ({
    fieldId: field.id,
    ...(field.widget ? { widgetNamespace: 'builtin', widgetId: field.widget } : {}),
  }));
  await cma('PUT', `/content_types/${ct.id}/editor_interface`, {
    body: { controls },
    headers: { 'X-Contentful-Version': ei.sys.version },
  });
  console.log(`✓ ${ct.id} (${fields.length} fields)`);
}
console.log(`${CONTENT_TYPES.length} content types active`);
