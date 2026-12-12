import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import { Suspense } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ConciergeBubble from "@/components/ConciergeBubble";
import Preview from "@/components/Preview";
import Tracking from "@/components/tracking/Tracking";
import DemoPanel from "@/components/tracking/DemoPanel";
import VisitBeacon from "@/components/tracking/VisitBeacon";
import { getPersonas, getSiteSettings } from "@/lib/contentful";
import { SITE_HOST, SITE_URL } from "@/lib/site";
import "./globals.css";

// Gotham (the original site's face) is licensed; Montserrat is the closest open match.
const sans = Montserrat({ variable: "--font-sans", subsets: ["latin"], weight: ["400", "500", "600", "700"] });

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSiteSettings();
  return { metadataBase: new URL(SITE_URL), title: { template: `%s | ${s?.fields.siteName || "UChicago Medicine"}`, default: s?.fields.siteName || "UChicago Medicine" } };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [settings, personas] = await Promise.all([getSiteSettings(), getPersonas()]);
  return (
    <html lang="en" className={sans.variable}>
      <body>
        <link rel="ard" href="/.well-known/ard.json" />
        <Suspense><Preview /></Suspense>
        {settings && <Header settings={settings} />}
        <main id="main">{children}</main>
        {settings && <Footer settings={settings} />}
        <Suspense>
          <Tracking
            site={SITE_HOST} beaconUrl={settings?.fields.salesforceBeaconUrl}
            braze={{ apiKey: settings?.fields.brazeApiKey, endpoint: settings?.fields.brazeSdkEndpoint, placement: settings?.fields.brazeBannerPlacement }}
          />
        </Suspense>
        <Suspense><VisitBeacon host={SITE_HOST} /></Suspense>
        <DemoPanel personas={personas} />
        {settings?.fields.conciergeSiteKey && <ConciergeBubble siteKey={settings.fields.conciergeSiteKey} siteName={settings.fields.siteName} />}
      </body>
    </html>
  );
}
