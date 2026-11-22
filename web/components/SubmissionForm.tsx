"use client";

import { useActionState, useEffect } from "react";
import { submitForm, type FormState } from "@/app/actions";
import { track } from "@/lib/tracking";
import type { FormField } from "@/lib/types";

export interface SubmissionFormProps {
  formId: string; title?: string; intro?: string; submitLabel: string; fields: FormField["fields"][]; compact?: boolean;
}

export default function SubmissionForm({ formId, title, intro, submitLabel, fields, compact }: SubmissionFormProps) {
  const [state, action, pending] = useActionState<FormState, FormData>(submitForm.bind(null, formId), {});
  // Only the form id is tracked: submitted values (email etc.) stay in Contentful.
  useEffect(() => { if (state.ok) track("formSubmit", { formId }); }, [state.ok, formId]);
  if (state.ok) return <p className="form-message ok" role="status">{state.message}</p>;
  return (
    <form action={action} noValidate>
      {title && (compact ? <label htmlFor={`${formId}-${fields[0]?.name}`}>{title}</label> : <h2>{title}</h2>)}
      {intro && <p>{intro}</p>}
      <div style={{ position: "absolute", left: "-9999px" }} aria-hidden="true">
        <input type="text" name="company_website" tabIndex={-1} autoComplete="off" />
      </div>
      <div className={compact ? "row" : undefined}>
        {fields.map((f) => {
          const id = `${formId}-${f.name}`;
          const err = state.errors?.[f.name];
          const common = { id, name: f.name, required: f.required, "aria-invalid": err ? true : undefined, "aria-describedby": err ? `${id}-err` : undefined };
          return (
            <div key={f.name} className={`field ${f.type === "checkbox" ? "field-checkbox" : ""}`}>
              {f.type === "checkbox" ? (
                <label><input type="checkbox" {...common} /> {f.label}</label>
              ) : (
                <>
                  {!compact && <label htmlFor={id}>{f.label}{f.required ? " *" : ""}</label>}
                  {compact && title && f !== fields[0] && <label htmlFor={id} className="visually-hidden">{f.label}</label>}
                  {compact && !title && <label htmlFor={id} className="visually-hidden">{f.label}</label>}
                  {f.type === "textarea" ? <textarea rows={5} placeholder={f.placeholder} {...common} />
                    : f.type === "select" ? (
                      <select {...common} defaultValue="">
                        <option value="">Select…</option>
                        {(f.options || []).map((o) => <option key={o}>{o}</option>)}
                      </select>
                    ) : <input type={f.type} placeholder={f.placeholder} autoComplete={f.type === "email" ? "email" : undefined} {...common} />}
                </>
              )}
              {err && <p id={`${id}-err`} className="form-message err">{err}</p>}
            </div>
          );
        })}
        <button className="btn" type="submit" disabled={pending}>{pending ? "Sending…" : submitLabel}</button>
      </div>
      {state.message && !state.errors && <p className="form-message err" role="alert">{state.message}</p>}
    </form>
  );
}
