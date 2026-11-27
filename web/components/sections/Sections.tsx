import { Suspense } from "react";
import Hero, { type HeroFields } from "./Hero";
import CardGrid, { type CardGridFields } from "./CardGrid";
import DirectorySearch, { type DirectoryFields } from "./DirectorySearch";
import PersonaSpotlight, { type PersonaSpotlightFields } from "./PersonaSpotlight";
import TabsShell from "./Tabs";
import { Accordion, Banner, FormBlock, Quote, RichTextSection, Video } from "./Generic";
import CtfImage from "../CtfImage";
import RichText from "../RichText";
import type { Card, Section } from "@/lib/types";

type RawParams = Record<string, string | string[] | undefined>;

/** Maps each section entry to its component by content type id. */
export default function Sections({ sections, searchParams }: { sections?: Section[]; searchParams?: Promise<RawParams> }) {
  return (
    <>
      {(sections || []).map((s, i) => {
        const type = s.sys.contentType?.sys.id;
        const id = s.sys.id;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const fields = s.fields as any;
        switch (type) {
          case "hero": return <Hero key={id} id={id} fields={fields as HeroFields} first={i === 0} />;
          case "cardGrid": return <CardGrid key={id} id={id} fields={fields as CardGridFields} />;
          case "richTextSection": return <RichTextSection key={id} id={id} fields={fields} />;
          case "accordion": return <Accordion key={id} id={id} fields={fields} />;
          case "quote": return <Quote key={id} id={id} fields={fields} />;
          case "video": return <Video key={id} id={id} fields={fields} />;
          case "banner": return <Banner key={id} id={id} fields={fields} />;
          case "formBlock": return <FormBlock key={id} id={id} fields={fields} />;
          case "personaSpotlight": return <PersonaSpotlight key={id} id={id} fields={fields as PersonaSpotlightFields} />;
          case "tabs":
          case "carousel": {
            const items: Card[] = fields.items || fields.slides || [];
            return (
              <TabsShell
                key={id} title={fields.title} carousel={type === "carousel"} labels={items.map((c) => c.fields.heading)}
                panels={items.map((c) => (
                  <div key={c.sys.id}>
                    {c.fields.image && <CtfImage asset={c.fields.image} sizes="(min-width: 1200px) 1200px, 100vw" />}
                    {type === "carousel" && <h3 style={{ marginTop: 16 }}>{c.fields.heading}</h3>}
                    <RichText doc={c.fields.body} />
                  </div>
                ))}
              />
            );
          }
          case "directorySearch":
            return (
              <Suspense key={id} fallback={<div className="container section"><p className="muted">Loading results…</p></div>}>
                <DirectorySearch id={id} fields={fields as DirectoryFields} searchParams={searchParams || Promise.resolve({})} />
              </Suspense>
            );
          default:
            return null;
        }
      })}
    </>
  );
}
