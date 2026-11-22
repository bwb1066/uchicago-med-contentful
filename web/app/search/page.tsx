import PageView, { pageMetadata } from "@/components/PageView";

export const generateMetadata = () => pageMetadata("search");

export default function Search({ searchParams }: PageProps<"/search">) {
  return <PageView slug="search" searchParams={searchParams} />;
}
