import { IntlShop, shopMeta } from "@/components/intl/IntlPages";

export const generateMetadata = () => shopMeta("hy");

export default function Page() {
  return <IntlShop lang="hy" />;
}
