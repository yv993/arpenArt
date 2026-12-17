import { IntlStores, storesMeta } from "@/components/intl/IntlPages";

export const generateMetadata = () => storesMeta("hy");

export default function Page() {
  return <IntlStores lang="hy" />;
}
