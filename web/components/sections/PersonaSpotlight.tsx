// "Recommended for you": next steps, doctors and locations for each persona.
// Every persona's panel is rendered here; PersonaPanels shows the visitor's.
import Link from "next/link";
import CtfImage from "../CtfImage";
import RichText from "../RichText";
import SmartLink from "../SmartLink";
import PersonaPanels from "./PersonaPanels";
import { inspect } from "@/lib/inspect";
import type { Persona } from "@/lib/types";

export type PersonaSpotlightFields = { title?: string; personas?: Persona[] };

function Panel({ persona: p }: { persona: Persona }) {
  const f = p.fields;
  return (
    <>
      <h2 {...inspect(p.sys.id, "headline")}>{f.headline}</h2>
      {f.intro && <p className="persona-intro" {...inspect(p.sys.id, "intro")}>{f.intro}</p>}

      {!!f.actions?.length && (
        <div className="persona-actions" {...inspect(p.sys.id, "actions")}>
          {f.actions.map((c) => (
            <article key={c.sys.id} className="persona-action">
              <h3 {...inspect(c.sys.id, "heading")}>{c.fields.heading}</h3>
              <RichText doc={c.fields.body} />
              {c.fields.linkLabel && <SmartLink url={c.fields.linkUrl} className="see-more">{c.fields.linkLabel}</SmartLink>}
            </article>
          ))}
        </div>
      )}

      {!!f.physicians?.length && (
        <>
          <h3 className="persona-subhead">Doctors to consider</h3>
          <ul className="persona-doctors" {...inspect(p.sys.id, "physicians")}>
            {f.physicians.map((d) => (
              <li key={d.sys.id}>
                <Link href={`/find-a-physician/physician/${d.fields.slug}`}>
                  <span className="photo"><CtfImage asset={d.fields.photo} alt="" width={160} sizes="80px" /></span>
                  <span>
                    <strong>{d.fields.name}</strong>
                    <small>{d.fields.specialties?.slice(0, 2).map((s) => s.fields.name).join(", ")}</small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      {!!f.locations?.length && (
        <>
          <h3 className="persona-subhead">Locations</h3>
          <ul className="persona-locations" {...inspect(p.sys.id, "locations")}>
            {f.locations.map((l) => (
              <li key={l.sys.id}>
                <Link href={`/find-a-location/${l.fields.slug}`}>
                  <span className="img"><CtfImage asset={l.fields.image} alt="" fill sizes="(min-width: 1024px) 400px, 100vw" /></span>
                  <strong>{l.fields.name}</strong>
                  {l.fields.city && <small>{l.fields.city}{l.fields.state ? `, ${l.fields.state}` : ""}</small>}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

export default function PersonaSpotlight({ fields: f }: { id: string; fields: PersonaSpotlightFields }) {
  const personas = f.personas || [];
  if (!personas.length) return null;
  return (
    <PersonaPanels
      title={f.title}
      personas={personas.map((p) => ({ key: p.fields.key, label: p.fields.label }))}
      panels={personas.map((p) => <Panel key={p.sys.id} persona={p} />)}
    />
  );
}
