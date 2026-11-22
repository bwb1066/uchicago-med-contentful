import CtfImage from "../CtfImage";
import SmartLink from "../SmartLink";
import SearchTabs from "./SearchTabs";
import { inspect } from "@/lib/inspect";
import type { Asset, Form } from "@/lib/types";

export type HeroFields = {
  headline: string; headlineUrl?: string; subhead?: string; image?: Asset; ctaLabel?: string; ctaUrl?: string;
  theme?: string; searchHeading?: string; searchForms?: Form[];
};

export default function Hero({ id, fields: f, first }: { id: string; fields: HeroFields; first?: boolean }) {
  const forms = (f.searchForms || []).map((form) => ({
    id: form.sys.id,
    title: form.fields.title || form.fields.internalName,
    action: form.fields.resultsPath || "/",
    submitLabel: form.fields.submitLabel,
    viewAllLabel: form.fields.viewAllLabel,
    fields: (form.fields.fields || []).map((x) => x.fields),
  }));
  return (
    <section className={`hero ${f.theme || "dark"}`}>
      <div className="hero-media" {...inspect(id, "image")}>
        <CtfImage asset={f.image} fill priority={first} sizes="100vw" />
        <div className="hero-intro">
          <div className="container">
            <h1 {...inspect(id, "headline")}>{f.headlineUrl ? <SmartLink url={f.headlineUrl}>{f.headline}</SmartLink> : f.headline}</h1>
            {f.subhead && <p>{f.subhead}</p>}
            {f.ctaLabel && <SmartLink url={f.ctaUrl} className="btn btn-lg" {...inspect(id, "ctaLabel")}>{f.ctaLabel}</SmartLink>}
          </div>
        </div>
      </div>
      {forms.length > 0 && (
        <div className="container" {...inspect(id, "searchForms")}>
          <SearchTabs heading={f.searchHeading} forms={forms} />
        </div>
      )}
    </section>
  );
}
