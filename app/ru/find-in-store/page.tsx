import { IntlStores, storesMeta } from "@/components/intl/IntlPages";

export const generateMetadata = () => storesMeta("ru");

export default function Page() {
  return <IntlStores lang="ru" />;
}
