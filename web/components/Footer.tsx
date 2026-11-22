import CtfImage from "./CtfImage";
import SmartLink from "./SmartLink";
import SubmissionForm from "./SubmissionForm";
import { inspect } from "@/lib/inspect";
import type { SiteSettings } from "@/lib/types";

export default function Footer({ settings }: { settings: SiteSettings }) {
  const s = settings.fields;
  const groups = s.footerNav?.fields.items || [];
  const social = groups.find((g) => g.fields.label === "Social");
  const columns = groups.filter((g) => g !== social);
  const news = s.newsletterForm;
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-cols" {...inspect(s.footerNav?.sys.id, "items")}>
          {columns.map((g) => (
            <nav key={g.sys.id} aria-label={g.fields.label}>
              <h2>{g.fields.label}</h2>
              <ul>{(g.fields.children || []).map((l) => <li key={l.sys.id}><SmartLink url={l.fields.url}>{l.fields.label}</SmartLink></li>)}</ul>
            </nav>
          ))}
          <div>
            {s.appointmentPhone && (
              <p className="footer-tel">Appointments: <a href={`tel:${s.appointmentPhone.replace(/\D/g, "")}`}>{s.appointmentPhone}</a></p>
            )}
            {social && (
              <ul className="footer-social" aria-label="Social media">
                {(social.fields.children || []).map((l) => <li key={l.sys.id}><a href={l.fields.url}>{l.fields.label}</a></li>)}
              </ul>
            )}
            {news && (
              <div className="footer-newsletter" style={{ marginTop: 20 }} {...inspect(news.sys.id, "fields")}>
                <SubmissionForm
                  compact formId={news.sys.id} title={news.fields.title} submitLabel={news.fields.submitLabel}
                  fields={(news.fields.fields || []).map((f) => f.fields)}
                />
              </div>
            )}
            <div className="footer-badges" style={{ marginTop: 20 }}>
              {(s.awardBadges || []).map((b) => <CtfImage key={b.sys.id} asset={b} width={180} />)}
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          {s.address && <address>{s.address}{s.mainPhone && <>{"\n"}<a href={`tel:${s.mainPhone}`}>{s.mainPhone}</a></>}</address>}
          {s.copyright && <p>{s.copyright}</p>}
        </div>
      </div>
    </footer>
  );
}
