import Form from "next/form";
import Icon from "./Icon";
import type { FormField } from "@/lib/types";

export type Option = { value: string; label: string };
export type OptionSets = Partial<Record<"specialties" | "cities" | "locationTypes", Option[]>>;

export interface SearchFormProps {
  id: string; action: string; submitLabel: string; fields: FormField["fields"][];
  options?: OptionSets; values?: Record<string, string | undefined>; layout?: "row" | "stack";
}

/** A Contentful "search" Form entry rendered as a GET form that navigates to its results page. */
export default function SearchForm({ id, action, submitLabel, fields, options = {}, values = {}, layout = "stack" }: SearchFormProps) {
  return (
    <Form action={action} className={layout === "row" ? "search-row" : undefined} role="search">
      {fields.map((f) => {
        const fid = `${id}-${f.name}`;
        const opts = f.optionsSource && f.optionsSource !== "static" ? options[f.optionsSource] || [] : (f.options || []).map((o) => ({ value: o, label: o }));
        if (f.type === "checkbox") {
          return (
            <div key={f.name} className="field field-checkbox">
              <label><input type="checkbox" id={fid} name={f.name} defaultChecked={!!values[f.name]} /> {f.label}</label>
            </div>
          );
        }
        return (
          <div key={f.name} className={`field ${f.type === "search" && layout === "row" ? "field-search" : ""}`}>
            <label htmlFor={fid} className={layout === "row" ? "visually-hidden" : undefined}>{f.label}</label>
            {f.type === "search" && layout === "row" && <Icon name="search" />}
            {f.type === "select" ? (
              <select id={fid} name={f.name} defaultValue={values[f.name] || ""}>
                <option value="">All</option>
                {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            ) : (
              <input id={fid} name={f.name} type={f.type === "search" ? "search" : "text"} placeholder={f.placeholder} defaultValue={values[f.name] || ""} />
            )}
          </div>
        );
      })}
      <button className="btn" type="submit">{submitLabel}</button>
    </Form>
  );
}
