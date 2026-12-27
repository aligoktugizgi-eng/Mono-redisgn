import { HomePage } from "@/components/pages/home";
import { alternatesFor } from "@/lib/metadata";

export const metadata = { alternates: alternatesFor({ key: "home" }, "en") };

export default function Page() {
  return <HomePage locale="en" />;
}
