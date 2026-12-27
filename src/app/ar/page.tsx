import { HomePage } from "@/components/pages/home";
import { alternatesFor } from "@/lib/metadata";

export const metadata = { alternates: alternatesFor({ key: "home" }, "ar") };

export default function Page() {
  return <HomePage locale="ar" />;
}
