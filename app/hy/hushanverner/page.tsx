import { IntlGuide, guideMeta } from "@/components/intl/IntlPages";

export const generateMetadata = () => guideMeta("hy");

export default function Page() {
  return <IntlGuide lang="hy" />;
}
