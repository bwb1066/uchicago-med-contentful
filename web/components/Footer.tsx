import CtfImage from "./CtfImage";
import SmartLink from "./SmartLink";
import SocialIcon from "./SocialIcon";
import SubmissionForm from "./SubmissionForm";
import { inspect } from "@/lib/inspect";
import type { SiteSettings } from "@/lib/types";

export default function Footer({ settings }: { settings: SiteSettings }) {
  const s = settings.fields;
  const groups = s.footerNav?.fields.items || [];
  const social = groups.find((g) => /social/i.test(g.fields.label));
  const legal = groups.find((g) => /polic|legal/i.test(g.fields.label));
  const columns = groups.filter((g) => g !== social && g !== legal);
  const news = s.newsletterForm;
  const [orgName, ...addressLines] = (s.address || "").split("\n");
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-top">
          <div className="footer-cols" {...inspect(s.footerNav?.sys.id, "items")}>
            {columns.map((g) => (
              <nav key={g.sys.id} aria-label={g.fields.label}>
                <h2>{g.fields.label}</h2>
                <ul>{(g.fields.children || []).map((l) => <li key={l.sys.id}><SmartLink url={l.fields.url}>{l.fields.label}</SmartLink></li>)}</ul>
              </nav>
            ))}
          </div>
          <div className="footer-badges" {...inspect(settings.sys.id, "awardBadges")}>
            {(s.awardBadges || []).map((b) => <CtfImage key={b.sys.id} asset={b} width={360} sizes="180px" />)}
          </div>
        </div>

        <div className="footer-mid">
          {s.appointmentPhone && (
            <p className="footer-tel" {...inspect(settings.sys.id, "appointmentPhone")}>
              <span>Appointments:</span>
              <a href={`tel:${s.appointmentPhone.replace(/\D/g, "")}`}>{s.appointmentPhone}</a>
            </p>
          )}
          {social && (
            <ul className="footer-social" aria-label="Social media">
              {(social.fields.children || []).map((l) => <li key={l.sys.id}><SocialIcon url={l.fields.url} label={l.fields.label} /></li>)}
            </ul>
          )}
          {news && (
            <div className="footer-newsletter" {...inspect(news.sys.id, "fields")}>
              <SubmissionForm
                compact formId={news.sys.id} title={news.fields.title} submitLabel={news.fields.submitLabel}
                fields={(news.fields.fields || []).map((f) => f.fields)}
              />
            </div>
          )}
        </div>

        <div className="footer-bottom">
          {s.address && (
            <address {...inspect(settings.sys.id, "address")}>
              <strong>{orgName}</strong><br />
              {addressLines.join(" ")}
              {s.mainPhone && <><br /><a href={`tel:${s.mainPhone}`}>{s.mainPhone}</a></>}
            </address>
          )}
          {legal && (
            <ul className="footer-legal" aria-label={legal.fields.label}>
              {(legal.fields.children || []).map((l) => <li key={l.sys.id}><SmartLink url={l.fields.url}>{l.fields.label}</SmartLink></li>)}
            </ul>
          )}
          {s.copyright && <p className="footer-copy">{s.copyright}</p>}
        </div>
      </div>
    </footer>
  );
}
