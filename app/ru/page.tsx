import { IntlHome, homeMeta } from "@/components/intl/IntlPages";

export const generateMetadata = () => homeMeta("ru");

export default function Page() {
  return <IntlHome lang="ru" />;
}
