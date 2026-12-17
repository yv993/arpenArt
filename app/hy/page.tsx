import { IntlHome, homeMeta } from "@/components/intl/IntlPages";

export const generateMetadata = () => homeMeta("hy");

export default function Page() {
  return <IntlHome lang="hy" />;
}
