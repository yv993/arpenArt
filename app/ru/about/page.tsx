import { IntlAbout, aboutMeta } from "@/components/intl/IntlPages";

export const generateMetadata = () => aboutMeta("ru");

export default function Page() {
  return <IntlAbout lang="ru" />;
}
