import { documentToReactComponents, type Options } from "@contentful/rich-text-react-renderer";
import { BLOCKS, INLINES, type Document } from "@contentful/rich-text-types";
import Link from "next/link";
import CtfImage from "./CtfImage";
import { href, isExternal } from "@/lib/links";
import type { Asset } from "@/lib/types";

const options: Options = {
  renderNode: {
    [INLINES.HYPERLINK]: (node, children) => {
      const url = href(node.data.uri as string);
      return isExternal(url) ? <a href={url}>{children}</a> : <Link href={url}>{children}</Link>;
    },
    [BLOCKS.EMBEDDED_ASSET]: (node) => <CtfImage asset={node.data.target as Asset} sizes="(min-width: 900px) 800px, 100vw" />,
    [BLOCKS.TABLE]: (_node, children) => <table><tbody>{children}</tbody></table>,
  },
  renderText: (text) => text.split("\n").flatMap((t, i) => (i ? [<br key={i} />, t] : [t])),
};

export default function RichText({ doc, className }: { doc?: Document; className?: string }) {
  if (!doc) return null;
  return <div className={`rich-text ${className || ""}`}>{documentToReactComponents(doc, options)}</div>;
}
