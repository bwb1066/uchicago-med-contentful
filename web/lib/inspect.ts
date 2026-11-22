// Contentful Live Preview inspector-mode tags: lets editors click a rendered
// field in the preview pane and jump to it in the entry editor.
export function inspect(entryId: string | undefined, fieldId: string) {
  return entryId ? { "data-contentful-entry-id": entryId, "data-contentful-field-id": fieldId } : {};
}
