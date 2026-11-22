import PageView, { pageMetadata } from "@/components/PageView";

export const generateMetadata = () => pageMetadata("find-a-location");

export default function FindALocation({ searchParams }: PageProps<"/find-a-location">) {
  return <PageView slug="find-a-location" searchParams={searchParams} />;
}
