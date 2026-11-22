import PageView, { pageMetadata } from "@/components/PageView";

export const generateMetadata = () => pageMetadata("find-a-physician");

export default function FindAPhysician({ searchParams }: PageProps<"/find-a-physician">) {
  return <PageView slug="find-a-physician" searchParams={searchParams} />;
}
