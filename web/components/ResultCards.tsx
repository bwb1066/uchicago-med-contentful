import Link from "next/link";
import CtfImage from "./CtfImage";
import type { Location, Physician } from "@/lib/types";

export function PhysicianCard({ p }: { p: Physician }) {
  const f = p.fields;
  const url = `/find-a-physician/physician/${f.slug}`;
  return (
    <article className="result-card">
      <Link href={url} className="photo" tabIndex={-1} aria-hidden="true"><CtfImage asset={f.photo} fill sizes="96px" alt="" /></Link>
      <div>
        <h3><Link href={url}>{f.name}</Link></h3>
        {f.specialties?.length ? <p className="muted">{f.specialties.map((s) => s.fields.name).join(", ")}</p> : null}
        {f.primaryLocation && <p className="muted">{f.primaryLocation.fields.name}{f.primaryLocation.fields.city ? `, ${f.primaryLocation.fields.city}` : ""}</p>}
        {f.acceptingNewPatients && <span className="pill ok">Accepting new patients</span>}
        {f.onlineScheduling && <span className="pill ok">Online scheduling</span>}
        {f.phone && <p className="muted" style={{ margin: 0 }}><a href={`tel:${f.phone}`}>{f.phone}</a></p>}
      </div>
    </article>
  );
}

export function LocationCard({ l }: { l: Location }) {
  const f = l.fields;
  const url = `/find-a-location/${f.slug}`;
  return (
    <article className="result-card loc-card">
      <Link href={url} className="img" tabIndex={-1} aria-hidden="true"><CtfImage asset={f.image} fill sizes="(min-width: 1200px) 300px, (min-width: 640px) 45vw, 100vw" alt="" /></Link>
      <div className="body">
        <h3><Link href={url}>{f.name}</Link></h3>
        <p className="muted" style={{ marginBottom: 8 }}>{[f.address1, f.city && `${f.city}, ${f.state || ""} ${f.zip || ""}`].filter(Boolean).join(" · ")}</p>
        {(f.locationTypes || []).map((t) => <span key={t} className="pill">{t}</span>)}
        {f.phone && <p className="muted" style={{ margin: 0 }}><a href={`tel:${f.phone}`}>{f.phone}</a></p>}
      </div>
    </article>
  );
}
