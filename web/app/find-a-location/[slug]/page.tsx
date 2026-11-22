import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Breadcrumb from "@/components/Breadcrumb";
import CtfImage from "@/components/CtfImage";
import RichText from "@/components/RichText";
import { PhysicianCard } from "@/components/ResultCards";
import TrackView from "@/components/tracking/TrackView";
import { getAllSlugs, getLocation, getPhysiciansAtLocation } from "@/lib/contentful";
import { inspect } from "@/lib/inspect";

export async function generateStaticParams() {
  return (await getAllSlugs("location")).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/find-a-location/[slug]">): Promise<Metadata> {
  const l = await getLocation((await params).slug);
  return l ? { title: l.fields.name, description: l.fields.summary, alternates: { types: { "text/markdown": `/find-a-location/${l.fields.slug}.md` } } } : {};
}

async function LocationDetail({ params }: { params: PageProps<"/find-a-location/[slug]">["params"] }) {
  const l = await getLocation((await params).slug);
  if (!l) notFound();
  const f = l.fields;
  const id = l.sys.id;
  const doctors = await getPhysiciansAtLocation(id);
  const address = [f.address1, f.address2, `${f.city || ""}, ${f.state || ""} ${f.zip || ""}`].filter(Boolean).join("\n");
  const directions = f.geo ? `https://www.google.com/maps/dir/?api=1&destination=${f.geo.lat},${f.geo.lon}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  return (
    <>
      <TrackView event="locationView" fields={{ locationSlug: f.slug, locationName: f.name, city: f.city, locationTypes: f.locationTypes?.join(",") }} />
      <Breadcrumb trail={[{ label: "Find a Location", href: "/find-a-location" }, { label: f.name }]} />
      <div className="container" style={{ paddingTop: 16 }}>
        <h1 {...inspect(id, "name")}>{f.name}</h1>
        {f.image && <div className="loc-hero" {...inspect(id, "image")}><CtfImage asset={f.image} fill priority sizes="(min-width: 1200px) 1200px, 100vw" /></div>}
        <div className="loc-layout">
          <div>
            {f.summary && <p style={{ fontSize: "1.15rem" }} {...inspect(id, "summary")}>{f.summary}</p>}
            <div {...inspect(id, "body")}><RichText doc={f.body} /></div>
            {f.services?.length ? (
              <>
                <h2>Services</h2>
                <p {...inspect(id, "services")}>{f.services.map((s) => <Link key={s.sys.id} className="pill" href={`/find-a-physician?specialty=${s.fields.slug}`}>{s.fields.name}</Link>)}</p>
              </>
            ) : null}
            {f.gallery && f.gallery.length > 1 && (
              <div className="card-grid cols-3" style={{ marginTop: 24 }} {...inspect(id, "gallery")}>
                {f.gallery.map((g) => <CtfImage key={g.sys.id} asset={g} sizes="(min-width: 1024px) 380px, 50vw" />)}
              </div>
            )}
            {doctors.length > 0 && (
              <>
                <h2 style={{ marginTop: 32 }}>Doctors at this location</h2>
                <div className="results">{doctors.map((p) => <PhysicianCard key={p.sys.id} p={p} />)}</div>
              </>
            )}
          </div>
          <aside className="info-box">
            <h2>Address</h2>
            <address style={{ fontStyle: "normal", whiteSpace: "pre-line" }} {...inspect(id, "address1")}>{address}</address>
            <p><a href={directions}>Get directions</a></p>
            {f.phone && <><h2>Phone</h2><p><a href={`tel:${f.phone}`}>{f.phone}</a></p></>}
            {f.hours && <><h2>Hours</h2><p style={{ whiteSpace: "pre-line" }} {...inspect(id, "hours")}>{f.hours}</p></>}
            {f.locationTypes?.length ? <p>{f.locationTypes.map((t) => <Link key={t} className="pill" href={`/find-a-location?type=${encodeURIComponent(t)}`}>{t}</Link>)}</p> : null}
          </aside>
        </div>
      </div>
    </>
  );
}

export default function LocationPage({ params }: PageProps<"/find-a-location/[slug]">) {
  return <Suspense fallback={<div className="container section"><p className="muted">Loading…</p></div>}><LocationDetail params={params} /></Suspense>;
}
