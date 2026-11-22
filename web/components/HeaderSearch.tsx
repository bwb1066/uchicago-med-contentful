import Form from "next/form";
import Icon from "./Icon";
import type { Form as FormEntry } from "@/lib/types";
import { inspect } from "@/lib/inspect";

/** The header's site-search Form entry, rendered as a GET form to its results page. */
export default function HeaderSearch({ form, id = "header-search", value }: { form?: FormEntry; id?: string; value?: string }) {
  if (!form) return null;
  const field = form.fields.fields?.[0]?.fields;
  return (
    <Form action={form.fields.resultsPath || "/search"} className="header-search" role="search" {...inspect(form.sys.id, "fields")}>
      <label htmlFor={id} className="visually-hidden">{field?.label || "Search"}</label>
      <Icon name="search" />
      <input id={id} type="search" name={field?.name || "q"} placeholder={field?.placeholder || "Search"} defaultValue={value} />
      <button type="submit" className="btn">{form.fields.submitLabel}</button>
    </Form>
  );
}
