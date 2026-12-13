import Link from "next/link";
import SearchForm from "../SearchForm";
import SiteSearch from "./SiteSearch";
import TrackView from "../tracking/TrackView";
import { LocationCard, PhysicianCard } from "../ResultCards";
import { getFilterOptions, searchLocations, searchPhysicians, type SearchParams } from "@/lib/contentful";
import { inspect } from "@/lib/inspect";
import type { Form, Location, Physician } from "@/lib/types";

export type DirectoryFields = { title: string; intro?: string; directory: "physicians" | "locations" | "all"; form?: Form; pageSize?: number };
type RawParams = Record<string, string | string[] | undefined>;

const KEYS: (keyof SearchParams)[] = ["q", "specialty", "city", "online", "type", "near", "page"];

export default async function DirectorySearch({ id, fields: f, searchParams }: { id: string; fields: DirectoryFields; searchParams: Promise<RawParams> }) {
  const raw = await searchParams;
  const params: SearchParams = Object.fromEntries(KEYS.map((k) => [k, typeof raw[k] === "string" ? (raw[k] as string).slice(0, 200) : undefined]));
  if (f.directory === "all") return <SiteSearch id={id} title={f.title} form={f.form} q={params.q || ""} perGroup={f.pageSize || 6} />;
  const isDocs = f.directory === "physicians";
  const [options, results] = await Promise.all([
    getFilterOptions(),
    isDocs ? searchPhysicians(params, f.pageSize || 12) : searchLocations(params, f.pageSize || 12),
  ]);
  const base = isDocs ? "/find-a-physician" : "/find-a-location";
  const pages = Math.max(1, Math.ceil(results.total / results.pageSize));
  const pageHref = (n: number) => {
    const q = new URLSearchParams(Object.entries({ ...params, page: String(n) }).filter(([, v]) => v) as [string, string][]);
    return `${base}?${q}`;
  };
  const form = f.form;
  const hasFilters = KEYS.some((k) => k !== "page" && params[k]);
  return (
    <section className="section" style={{ paddingTop: 24 }}>
      <TrackView event="search" fields={{ directory: f.directory, ...params, resultCount: results.total }} />
      <div className="container">
        <h1 {...inspect(id, "title")}>{f.title}</h1>
        {f.intro && <p className="muted" style={{ maxWidth: 720 }}>{f.intro}</p>}
        <div className="directory">
          {form && (
            <aside className="filters" aria-label="Search filters" {...inspect(form.sys.id, "fields")}>
              <SearchForm
                id={form.sys.id} action={base} submitLabel={form.fields.submitLabel}
                fields={[...(form.fields.fields || []).map((x) => x.fields), ...(params.near ? [{ label: "Near", name: "near", type: "text" as const }] : [])]}
                options={options} values={params as Record<string, string | undefined>}
              />
              {hasFilters && <Link href={base}>Clear all filters</Link>}
            </aside>
          )}
          <div>
            <p className="result-meta" aria-live="polite">
              {results.total} {isDocs ? (results.total === 1 ? "doctor" : "doctors") : (results.total === 1 ? "location" : "locations")}
              {params.near && !results.nearNote ? ` near ${params.near}` : ""}
            </p>
            {results.nearNote && <p className="form-message err">{results.nearNote}</p>}
            {"matchNote" in results && results.matchNote && <p className="result-note">{results.matchNote}</p>}
            <div className={`results ${isDocs ? "" : "locations"}`}>
              {isDocs
                ? (results.items as Physician[]).map((p) => <PhysicianCard key={p.sys.id} p={p} />)
                : (results.items as Location[]).map((l) => <LocationCard key={l.sys.id} l={l} />)}
            </div>
            {results.total === 0 && <p>No results. Try fewer filters or <Link href={base}>view all</Link>.</p>}
            {pages > 1 && (
              <nav className="pager" aria-label="Pagination">
                {results.page > 1 && <Link className="btn btn-outline" href={pageHref(results.page - 1)}>Previous</Link>}
                <span className="muted">Page {results.page} of {pages}</span>
                {results.page < pages && <Link className="btn btn-outline" href={pageHref(results.page + 1)}>Next</Link>}
              </nav>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
