import { IntlAbout, aboutMeta } from "@/components/intl/IntlPages";

export const generateMetadata = () => aboutMeta("hy");

export default function Page() {
  return <IntlAbout lang="hy" />;
}
