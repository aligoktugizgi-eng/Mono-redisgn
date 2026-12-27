import { ChevronIcon } from "./icons";
import type { Entry } from "@/content/types";

/** Questions that open one by one, with the browser's own disclosure element. */
export function Faq({ items }: { items: Entry[] }) {
  return (
    <div className="border-b border-line-strong">
      {items.map(([question, answer]) => (
        <details key={question} name="faq" className="group/faq smooth-details border-t border-line-strong">
          <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-6 text-h3 font-[560] [font-stretch:112%] [&::-webkit-details-marker]:hidden">
            {question}
            <ChevronIcon className="mt-1.5 shrink-0 text-muted transition-[rotate] duration-300 group-open/faq:rotate-180" />
          </summary>
          <div className="min-h-0 overflow-clip">
            <p className="max-w-prose pb-8 text-muted lg:text-lead">{answer}</p>
          </div>
        </details>
      ))}
    </div>
  );
}
