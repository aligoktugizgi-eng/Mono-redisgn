import { BenchStage } from "@/components/three/bench/bench-stage";
import { homeText } from "@/content/home";
import { dictionaries } from "@/lib/dictionary";
import { systemIds, type SystemId } from "@/lib/floor-systems";
import type { Locale } from "@/lib/routes";

export function BenchSection({ locale }: { locale: Locale }) {
  const names = dictionaries[locale].routes;
  const systems = Object.fromEntries(systemIds.map((id) => [id, names[id]])) as Record<SystemId, string>;
  return <BenchStage text={homeText[locale].bench} systems={systems} />;
}
