"use server";

// Submission forms: validate against the Form entry's own field definitions,
// then store the submission as a (never published) Form submission entry via the
// Content Management API, so the data stays in Contentful but off the public CDA.
import { headers } from "next/headers";
import { createClient } from "contentful";
import type { Form } from "@/lib/types";

export interface FormState { ok?: boolean; message?: string; errors?: Record<string, string> }

const space = process.env.CONTENTFUL_SPACE_ID!;
const environment = process.env.CONTENTFUL_ENVIRONMENT || "master";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function submitForm(formId: string, _prev: FormState, data: FormData): Promise<FormState> {
  if (data.get("company_website")) return { ok: true, message: "Thanks!" }; // honeypot

  const cda = createClient({ space, environment, accessToken: process.env.CONTENTFUL_ACCESS_TOKEN! });
  let form: Form;
  try {
    form = (await cda.withoutUnresolvableLinks.getEntry(formId, { include: 1 })) as unknown as Form;
  } catch {
    return { ok: false, message: "This form is unavailable." };
  }
  if (form.fields.kind !== "submission") return { ok: false, message: "This form does not accept submissions." };

  const values: Record<string, string | boolean> = {};
  const errors: Record<string, string> = {};
  for (const f of form.fields.fields || []) {
    const { name, type, required, label } = f.fields;
    const raw = data.get(name);
    const v = type === "checkbox" ? raw === "on" : String(raw ?? "").trim().slice(0, 5000);
    if (required && (v === "" || v === false)) errors[name] = `${label} is required.`;
    else if (type === "email" && v && !EMAIL.test(String(v))) errors[name] = "Enter a valid email address.";
    values[name] = v;
  }
  if (Object.keys(errors).length) return { ok: false, errors, message: "Please fix the highlighted fields." };

  const referer = (await headers()).get("referer");
  const sourcePath = referer ? new URL(referer).pathname : undefined;
  const summary = `${form.fields.title || form.fields.internalName}: ${values.email || Object.values(values)[0] || "submission"}`.slice(0, 255);
  const res = await fetch(`https://api.contentful.com/spaces/${space}/environments/${environment}/entries`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.CONTENTFUL_MANAGEMENT_TOKEN}`,
      "Content-Type": "application/vnd.contentful.management.v1+json",
      "X-Contentful-Content-Type": "formSubmission",
    },
    body: JSON.stringify({
      fields: {
        summary: { "en-US": summary },
        form: { "en-US": { sys: { type: "Link", linkType: "Entry", id: formId } } },
        data: { "en-US": values },
        ...(sourcePath ? { sourcePath: { "en-US": sourcePath } } : {}),
        submittedAt: { "en-US": new Date().toISOString() },
      },
    }),
  });
  if (!res.ok) {
    console.error("formSubmission create failed", res.status, await res.text());
    return { ok: false, message: "Something went wrong. Please try again." };
  }
  return { ok: true, message: form.fields.successMessage || "Thank you!" };
}
