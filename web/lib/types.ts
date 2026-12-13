// Shapes of resolved Contentful entries as the delivery client returns them
// (withoutUnresolvableLinks: linked entries/assets are inlined, missing links dropped).
import type { Document } from "@contentful/rich-text-types";

export interface Sys { id: string; contentType?: { sys: { id: string } } }
export interface Entry<F> { sys: Sys; fields: F }

export interface AssetFile { url: string; contentType: string; details?: { image?: { width: number; height: number } } }
export type Asset = Entry<{ title?: string; description?: string; file?: AssetFile }>;

export type NavItem = Entry<{ label: string; url?: string; children?: NavItem[]; variant?: "default" | "button" | "highlight"; icon?: "none" | "user" | "monster" | "search" }>;
export type Navigation = Entry<{ internalName: string; items?: NavItem[] }>;

export type FormField = Entry<{
  label: string; name: string; type: "text" | "search" | "email" | "tel" | "textarea" | "select" | "checkbox";
  placeholder?: string; required?: boolean; optionsSource?: "static" | "specialties" | "locationTypes" | "cities"; options?: string[];
}>;
export type Form = Entry<{
  internalName: string; title?: string; kind: "site-search" | "physician-search" | "location-search" | "submission";
  intro?: string; fields?: FormField[]; submitLabel: string; resultsPath?: string; viewAllLabel?: string; successMessage?: string;
}>;

export type SiteSettings = Entry<{
  siteName: string; logo?: Asset; utilityNav?: Navigation; primaryNav?: Navigation; footerNav?: Navigation;
  appointmentPhone?: string; address?: string; mainPhone?: string; awardBadges?: Asset[]; newsletterForm?: Form; searchForm?: Form;
  copyright?: string; conciergeSiteKey?: string; salesforceBeaconUrl?: string;
  brazeApiKey?: string; brazeSdkEndpoint?: string; brazeBannerPlacement?: string;
}>;

export type Card = Entry<{ heading: string; body?: Document; image?: Asset; linkLabel?: string; linkUrl?: string }>;

export type Section =
  | Entry<{ headline: string; headlineUrl?: string; subhead?: string; image?: Asset; ctaLabel?: string; ctaUrl?: string; theme?: string; searchHeading?: string; searchForms?: Form[] }>
  | Entry<{ title?: string; subtitle?: string; columns?: string; background?: string; cards?: Card[] }>
  | Entry<Record<string, unknown>>;

export type Page = Entry<{ title: string; slug: string; seoTitle?: string; seoDescription?: string; ogImage?: Asset; sections?: Section[] }>;

export type Specialty = Entry<{ name: string; slug: string; serviceUrl?: string; featured?: boolean; conditions?: string[] }>;

export type Location = Entry<{
  name: string; slug: string; summary?: string; image?: Asset; gallery?: Asset[]; locationTypes?: string[]; services?: Specialty[];
  address1?: string; address2?: string; city?: string; state?: string; zip?: string; geo?: { lat: number; lon: number };
  phone?: string; hours?: string; body?: Document;
}>;

export type Physician = Entry<{
  name: string; slug: string; firstName?: string; lastName?: string; degrees?: string; academicTitle?: string; photo?: Asset;
  specialties?: Specialty[]; clinicalInterests?: string[]; primaryLocation?: Location; otherLocations?: Location[];
  phone?: string; acceptingNewPatients?: boolean; onlineScheduling?: boolean; pediatric?: boolean; gender?: string; languages?: string[]; bio?: Document;
  medicalEducation?: string; residency?: string; fellowship?: string; boardCertifications?: string;
}>;

export type Persona = Entry<{
  key: string; label: string; note?: string; headline: string; intro?: string;
  actions?: Card[]; physicians?: Physician[]; locations?: Location[];
}>;
/** What the ?demo panel needs to list personas. */
export type PersonaOption = { key: string; label: string; note?: string };
