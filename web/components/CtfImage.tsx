import Image from "next/image";
import type { Asset } from "@/lib/types";

type Props = { asset?: Asset; alt?: string; sizes?: string; priority?: boolean; fill?: boolean; width?: number; className?: string };

export default function CtfImage({ asset, alt, sizes, priority, fill, width, className }: Props) {
  const file = asset?.fields.file;
  if (!file?.url) return null;
  const dims = file.details?.image;
  const src = file.url.startsWith("//") ? `https:${file.url}` : file.url;
  const altText = alt ?? asset!.fields.description ?? asset!.fields.title ?? "";
  if (fill) return <Image src={src} alt={altText} fill sizes={sizes || "100vw"} priority={priority} className={className} />;
  const w = width || dims?.width || 800;
  const h = dims ? Math.round((w / dims.width) * dims.height) : Math.round(w * 0.6);
  return <Image src={src} alt={altText} width={w} height={h} sizes={sizes} priority={priority} className={className} />;
}
