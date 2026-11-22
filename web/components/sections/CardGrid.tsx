import CtfImage from "../CtfImage";
import RichText from "../RichText";
import SmartLink from "../SmartLink";
import { inspect } from "@/lib/inspect";
import type { Card } from "@/lib/types";

export type CardGridFields = { title?: string; subtitle?: string; columns?: string; background?: string; cards?: Card[] };

export default function CardGrid({ id, fields: f }: { id: string; fields: CardGridFields }) {
  const cols = f.columns || "3";
  return (
    <section className={`section ${f.background === "gray" ? "gray" : ""}`}>
      <div className="container">
        {f.title && <h2 {...inspect(id, "title")}>{f.title}</h2>}
        {f.subtitle && <p>{f.subtitle}</p>}
        <div className={`card-grid cols-${cols}`}>
          {(f.cards || []).map((c) => (
            <article key={c.sys.id} className="promo-card">
              {c.fields.image && (
                <SmartLink url={c.fields.linkUrl} className="img" tabIndex={-1} aria-hidden="true" {...inspect(c.sys.id, "image")}>
                  <CtfImage asset={c.fields.image} fill sizes={`(min-width: 1024px) ${Math.round(1200 / Number(cols))}px, (min-width: 640px) 50vw, 100vw`} />
                </SmartLink>
              )}
              <div className="details">
                <h3 {...inspect(c.sys.id, "heading")}>{c.fields.linkUrl ? <SmartLink url={c.fields.linkUrl}>{c.fields.heading}</SmartLink> : c.fields.heading}</h3>
                <RichText doc={c.fields.body} />
                {c.fields.linkLabel && <SmartLink url={c.fields.linkUrl} className="see-more">{c.fields.linkLabel}</SmartLink>}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
