import { IntlShop, shopMeta } from "@/components/intl/IntlPages";

export const generateMetadata = () => shopMeta("ru");

export default function Page() {
  return <IntlShop lang="ru" />;
}
