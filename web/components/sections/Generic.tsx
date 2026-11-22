// Simple section types: rich text, accordion, quote, video, CTA banner, form.
import CtfImage from "../CtfImage";
import RichText from "../RichText";
import SmartLink from "../SmartLink";
import SubmissionForm from "../SubmissionForm";
import SearchForm from "../SearchForm";
import { inspect } from "@/lib/inspect";
import type { Asset, Card, Form } from "@/lib/types";
import type { Document } from "@contentful/rich-text-types";

type P<F> = { id: string; fields: F };

export function RichTextSection({ id, fields: f }: P<{ title?: string; body?: Document }>) {
  return (
    <section className="section"><div className="container" {...inspect(id, "body")}>
      {f.title && <h2>{f.title}</h2>}
      <RichText doc={f.body} />
    </div></section>
  );
}

export function Accordion({ id, fields: f }: P<{ title?: string; items?: Card[] }>) {
  return (
    <section className="section accordion"><div className="container" {...inspect(id, "items")}>
      {f.title && <h2>{f.title}</h2>}
      {(f.items || []).map((i) => (
        <details key={i.sys.id}>
          <summary>{i.fields.heading}</summary>
          <RichText doc={i.fields.body} />
        </details>
      ))}
    </div></section>
  );
}

export function Quote({ id, fields: f }: P<{ quote: string; attribution?: string; image?: Asset }>) {
  return (
    <section className="section quote"><div className="container" {...inspect(id, "quote")}>
      <figure style={{ margin: 0, display: "flex", gap: 24, alignItems: "center" }}>
        {f.image && <div style={{ width: 120, flex: "0 0 120px" }}><CtfImage asset={f.image} width={240} /></div>}
        <div>
          <blockquote>{f.quote}</blockquote>
          {f.attribution && <figcaption className="muted">— {f.attribution}</figcaption>}
        </div>
      </figure>
    </div></section>
  );
}

function embedUrl(url: string) {
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vm = url.match(/vimeo\.com\/(\d+)/);
  if (vm) return `https://player.vimeo.com/video/${vm[1]}`;
  return null;
}

export function Video({ id, fields: f }: P<{ title?: string; url: string; poster?: Asset }>) {
  const embed = embedUrl(f.url);
  return (
    <section className="section"><div className="container" {...inspect(id, "url")}>
      {f.title && <h2>{f.title}</h2>}
      {embed ? <iframe className="video-frame" src={embed} title={f.title || "Video"} allow="encrypted-media; picture-in-picture" allowFullScreen loading="lazy" />
        : <video className="video-frame" src={f.url} controls poster={f.poster?.fields.file?.url} />}
    </div></section>
  );
}

export function Banner({ id, fields: f }: P<{ heading: string; body?: string; image?: Asset; ctaLabel?: string; ctaUrl?: string; theme?: string }>) {
  return (
    <section className="section"><div className="container">
      <div className={`banner ${f.theme || "maroon"}`} {...inspect(id, "heading")}>
        <h2>{f.heading}</h2>
        {f.body && <p>{f.body}</p>}
        {f.ctaLabel && <SmartLink url={f.ctaUrl} className="btn">{f.ctaLabel}</SmartLink>}
      </div>
    </div></section>
  );
}

export function FormBlock({ id, fields: f }: P<{ title?: string; intro?: string; form: Form }>) {
  const form = f.form;
  if (!form) return null;
  const fields = (form.fields.fields || []).map((x) => x.fields);
  return (
    <section className="section"><div className="container" style={{ maxWidth: 720 }} {...inspect(id, "form")}>
      {f.title && <h2>{f.title}</h2>}
      {f.intro && <p>{f.intro}</p>}
      {form.fields.kind === "submission"
        ? <SubmissionForm formId={form.sys.id} intro={form.fields.intro} submitLabel={form.fields.submitLabel} fields={fields} />
        : <SearchForm id={form.sys.id} action={form.fields.resultsPath || "/"} submitLabel={form.fields.submitLabel} fields={fields} />}
    </div></section>
  );
}
