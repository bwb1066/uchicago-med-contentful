import Link from "next/link";
import type { ComponentProps } from "react";
import { href, isExternal } from "@/lib/links";

/** next/link for pages in this replica, plain <a> for everything else. */
export default function SmartLink({ url, ...rest }: { url?: string } & Omit<ComponentProps<"a">, "href">) {
  const to = href(url);
  return isExternal(to) ? <a href={to} {...rest} /> : <Link href={to} {...rest} />;
}
