import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment, Suspense } from "react";
import Breadcrumb from "@/components/Breadcrumb";
import CtfImage from "@/components/CtfImage";
import RichText from "@/components/RichText";
import SmartLink from "@/components/SmartLink";
import TrackView from "@/components/tracking/TrackView";
import { getAllSlugs, getPhysician } from "@/lib/contentful";
import { inspect } from "@/lib/inspect";

export async function generateStaticParams() {
  return (await getAllSlugs("physician")).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/find-a-physician/physician/[slug]">): Promise<Metadata> {
  const p = await getPhysician((await params).slug);
  if (!p) return {};
  const specs = p.fields.specialties?.map((s) => s.fields.name).join(", ");
  return { title: p.fields.name, description: `${p.fields.name}${specs ? ` — ${specs}` : ""} at UChicago Medicine.`,
    alternates: { types: { "text/markdown": `/find-a-physician/physician/${p.fields.slug}.md` } },
  };
}

async function Profile({ params }: { params: PageProps<"/find-a-physician/physician/[slug]">["params"] }) {
  const p = await getPhysician((await params).slug);
  if (!p) notFound();
  const f = p.fields;
  const id = p.sys.id;
  const loc = f.primaryLocation;
  const facts: [string, string | undefined][] = [
    ["Medical school", f.medicalEducation], ["Residency", f.residency], ["Fellowship", f.fellowship],
    ["Board certifications", f.boardCertifications], ["Languages", f.languages?.join(", ")], ["Gender", f.gender !== "Unspecified" ? f.gender : undefined],
  ];
  return (
    <>
      <TrackView event="physicianView" fields={{
        physicianSlug: f.slug, physicianName: f.name, specialties: f.specialties?.map((s) => s.fields.slug).join(","),
        locationSlug: loc?.fields.slug, onlineScheduling: !!f.onlineScheduling,
      }} />
      <Breadcrumb trail={[{ label: "Find a Doctor", href: "/find-a-physician" }, { label: f.name }]} />
      <div className="container profile">
        <div>
          <div className="portrait" {...inspect(id, "photo")}><CtfImage asset={f.photo} fill sizes="260px" priority alt={`${f.name} headshot`} /></div>
          {f.phone && <p style={{ marginTop: 16 }}><strong>Appointments</strong><br /><a href={`tel:${f.phone}`}>{f.phone}</a></p>}
          {f.acceptingNewPatients && <span className="pill ok">Accepting new patients</span>}
          {f.onlineScheduling && <span className="pill ok">Online scheduling available</span>}
        </div>
        <div>
          <h1 {...inspect(id, "name")}>{f.name}</h1>
          {f.academicTitle && <p className="muted" {...inspect(id, "academicTitle")}>{f.academicTitle}</p>}
          {f.specialties?.length ? (
            <p {...inspect(id, "specialties")}>
              {f.specialties.map((s) => (
                <Link key={s.sys.id} className="pill" href={`/find-a-physician?specialty=${s.fields.slug}`}>{s.fields.name}</Link>
              ))}
            </p>
          ) : null}
          <div {...inspect(id, "bio")}><RichText doc={f.bio} /></div>
          {f.clinicalInterests?.length ? (
            <>
              <h2>Clinical interests</h2>
              <p {...inspect(id, "clinicalInterests")}>{f.clinicalInterests.map((c) => <span key={c} className="pill">{c}</span>)}</p>
            </>
          ) : null}
          {loc && (
            <>
              <h2>Location</h2>
              <p {...inspect(id, "primaryLocation")}>
                <Link href={`/find-a-location/${loc.fields.slug}`}><strong>{loc.fields.name}</strong></Link><br />
                {loc.fields.address1}<br />{loc.fields.city}, {loc.fields.state} {loc.fields.zip}
              </p>
            </>
          )}
          {facts.some(([, v]) => v) && (
            <div className="facts">
              <h2>Education &amp; background</h2>
              <dl>{facts.filter(([, v]) => v).map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd style={{ whiteSpace: "pre-line" }}>{v}</dd></Fragment>)}</dl>
            </div>
          )}
          <p style={{ marginTop: 24 }}><SmartLink className="btn" url="/find-a-physician">Find another doctor</SmartLink></p>
        </div>
      </div>
    </>
  );
}

export default function PhysicianPage({ params }: PageProps<"/find-a-physician/physician/[slug]">) {
  return <Suspense fallback={<div className="container section"><p className="muted">Loading…</p></div>}><Profile params={params} /></Suspense>;
}
