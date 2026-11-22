import Link from "next/link";
import CtfImage from "./CtfImage";
import HeaderSearch from "./HeaderSearch";
import HeaderScroll from "./HeaderScroll";
import Icon from "./Icon";
import MegaMenu, { type MenuItem } from "./MegaMenu";
import SmartLink from "./SmartLink";
import { href } from "@/lib/links";
import { inspect } from "@/lib/inspect";
import type { NavItem, SiteSettings } from "@/lib/types";

const toMenu = (n: NavItem): MenuItem => ({
  id: n.sys.id,
  label: n.fields.label,
  url: n.fields.url ? href(n.fields.url) : undefined,
  icon: n.fields.icon,
  variant: n.fields.variant,
  children: n.fields.children?.map(toMenu),
});

export default function Header({ settings }: { settings: SiteSettings }) {
  const utility = settings.fields.utilityNav?.fields.items || [];
  // "button" items (MyChart) render as the header CTA instead of in the eyebrow strip
  const eyebrow = utility.filter((i) => i.fields.variant !== "button");
  const buttons = utility.filter((i) => i.fields.variant === "button");
  const primary = (settings.fields.primaryNav?.fields.items || []).map(toMenu);
  return (
    <header className="site-header">
      <a className="skip-link" href="#main">Skip to main content</a>
      <nav className="eyebrow" aria-label="Utility navigation" {...inspect(settings.fields.utilityNav?.sys.id, "items")}>
        <div className="container">
          <ul>
            {eyebrow.map((i) => (
              <li key={i.sys.id} className={i.fields.variant === "highlight" ? "highlight" : undefined}>
                <SmartLink url={i.fields.url}><Icon name={i.fields.icon} />{i.fields.label}</SmartLink>
              </li>
            ))}
          </ul>
        </div>
      </nav>
      <div className="container header-main">
        <Link href="/" className="logo" {...inspect(settings.sys.id, "logo")}>
          <CtfImage asset={settings.fields.logo} alt={settings.fields.siteName} width={420} priority />
        </Link>
        <div className="header-right">
          <div className="header-row">
            {buttons.map((b) => (
              <SmartLink key={b.sys.id} url={b.fields.url} className="btn header-cta"><Icon name={b.fields.icon} />{b.fields.label}</SmartLink>
            ))}
            <MegaMenu items={primary} utility={utility.map(toMenu)} />
          </div>
          <div className="header-search-row"><HeaderSearch form={settings.fields.searchForm} /></div>
        </div>
      </div>
      <div className="container mobile-search-bar"><HeaderSearch form={settings.fields.searchForm} id="mobile-search" /></div>
      <HeaderScroll />
    </header>
  );
}
