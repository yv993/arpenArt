import { IntlLine, lineMeta } from "@/components/intl/IntlPages";
import { INTL_SLUGS } from "@/lib/intl";

// unknown slugs are a real 404 (middleware.ts answers them before rendering)
export const dynamicParams = false;
export function generateStaticParams() {
  return [...INTL_SLUGS].map((slug) => ({ slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  return lineMeta("hy", (await params).slug);
}

export default async function Page({ params }: Props) {
  return <IntlLine lang="hy" slug={(await params).slug} />;
}
