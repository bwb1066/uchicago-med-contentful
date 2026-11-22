import Link from "next/link";
import HeaderSearch from "../HeaderSearch";
import { LocationCard, PhysicianCard } from "../ResultCards";
import TrackView from "../tracking/TrackView";
import { searchAll } from "@/lib/contentful";
import { inspect } from "@/lib/inspect";
import type { Form } from "@/lib/types";

/** Site search over doctors, locations and specialties, grouped, each with a "see all" into its directory. */
export default async function SiteSearch({ id, title, form, q, perGroup }: { id: string; title: string; form?: Form; q: string; perGroup: number }) {
  const r = await searchAll(q, perGroup);
  const enc = encodeURIComponent(q);
  const total = r.physicians.total + r.locations.total + r.specialties.total;
  return (
    <section className="section" style={{ paddingTop: 24 }}>
      {q && <TrackView event="search" fields={{ directory: "all", q, resultCount: total }} />}
      <div className="container">
        <h1 {...inspect(id, "title")}>{title}</h1>
        <div style={{ maxWidth: 720 }}><HeaderSearch form={form} id="site-search-page" value={q} /></div>
        {q && <p className="result-meta" aria-live="polite" style={{ marginTop: 16 }}>{total} results for “{q}”</p>}
        {q && total === 0 && <p>No results. Try a doctor&apos;s name, a specialty, a condition or a city.</p>}

        {r.specialties.items.length > 0 && (
          <div className="search-group">
            <h2>Specialties</h2>
            <p>{r.specialties.items.map((s) => <Link key={s.sys.id} className="pill" href={`/find-a-physician?specialty=${s.fields.slug}`}>{s.fields.name}</Link>)}</p>
          </div>
        )}
        {r.physicians.items.length > 0 && (
          <div className="search-group">
            <h2>Doctors <span className="muted">({r.physicians.total})</span></h2>
            <div className="results">{r.physicians.items.map((p) => <PhysicianCard key={p.sys.id} p={p} />)}</div>
            {r.physicians.total > r.physicians.items.length && <p><Link href={`/find-a-physician?q=${enc}`}>See all {r.physicians.total} doctors</Link></p>}
          </div>
        )}
        {r.locations.items.length > 0 && (
          <div className="search-group">
            <h2>Locations <span className="muted">({r.locations.total})</span></h2>
            <div className="results locations">{r.locations.items.map((l) => <LocationCard key={l.sys.id} l={l} />)}</div>
            {r.locations.total > r.locations.items.length && <p><Link href={`/find-a-location?q=${enc}`}>See all {r.locations.total} locations</Link></p>}
          </div>
        )}
      </div>
    </section>
  );
}
