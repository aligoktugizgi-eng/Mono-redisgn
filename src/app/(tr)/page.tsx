import { HomePage } from "@/components/pages/home";
import { alternatesFor } from "@/lib/metadata";

export const metadata = { alternates: alternatesFor({ key: "home" }, "tr") };

export default function Page() {
  return <HomePage locale="tr" />;
}
