import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHero } from "@/components/layout/page-hero";
import { Reveal } from "@/components/motion/marks";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, Figure, LinkCard, Slab } from "@/components/ui/card";
import { TextArea, TextField } from "@/components/ui/field";
import { DatumLine, Section, SectionHeading } from "@/components/ui/section";
import { dictionaries } from "@/lib/dictionary";
import { expertiseNav, routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Design system", robots: { index: false } };

const text = dictionaries.en;

const ground = [
  { name: "jet", hex: "#050505", use: "Page background", bg: "bg-jet" },
  { name: "jet-soft", hex: "#0A0A0A", use: "Cards, bands, inputs", bg: "bg-jet-soft" },
  { name: "jet-raised", hex: "#0F0F0F", use: "Raised cards", bg: "bg-jet-raised" },
  { name: "navy-1", hex: "#0A1628", use: "Soft glow, top card", bg: "bg-navy-1" },
  { name: "navy-2", hex: "#0F1C2E", use: "Picked and hovered", bg: "bg-navy-2" },
  { name: "navy-3", hex: "#1A2740", use: "Pressed, text selection", bg: "bg-navy-3" },
];

const marks = [
  { name: "soft", hex: "#E9EAEC", use: "Text, main button, focus", bg: "bg-soft" },
  { name: "muted", hex: "#9C9FA5", use: "Supporting text", bg: "bg-muted" },
  { name: "control", hex: "#767A81", use: "Input and button outlines", bg: "bg-control" },
  { name: "line-strong", hex: "#34363A", use: "Datum line, samples", bg: "bg-line-strong" },
  { name: "line", hex: "#1D1E20", use: "Dividers", bg: "bg-line" },
];

const type = [
  { name: "Display", token: "text-display", size: "42 to 84px", className: "text-display", sample: "Solid ground" },
  { name: "Heading 1", token: "text-h1", size: "36 to 64px", className: "text-h1", sample: "Millimetric flatness" },
  { name: "Heading 2", token: "text-h2", size: "28 to 44px", className: "text-h2", sample: "Proven before the field" },
  { name: "Heading 3", token: "text-h3", size: "20 to 24px", className: "text-h3", sample: "Resistant to chemicals, oil and load" },
];

const spacing = [
  { name: "gutter", use: "Page side margin, 20 to 56px", width: "w-gutter" },
  { name: "section-tight", use: "Compact band, 48 to 80px", width: "w-section-tight" },
  { name: "section", use: "Standard band, 72 to 144px", width: "w-section" },
];

function Swatches({ items }: { items: typeof ground }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none">
      {items.map((item) => (
        <li key={item.name}>
          <div className={`h-28 rounded-cut border border-line lg:h-36 ${item.bg}`} />
          <p className="mt-3 font-medium">{item.name}</p>
          <p className="text-small text-muted">{item.hex}</p>
          <p className="text-small text-muted">{item.use}</p>
        </li>
      ))}
    </ul>
  );
}

/** For whoever works on the site: `npm run dev` shows it. Visitors of the finished site get the page for wrong addresses. */
export default function DesignSystemPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <>
      <PageHero
        title="Design system"
        lead="The colours, type, spacing and parts behind the new Monoblok website. Everything on this page is the live component."
        actions={
          <>
            <ButtonLink href="#cards" size="lg" arrow>
              See the cards
            </ButtonLink>
            <ButtonLink href="#colour" size="lg" variant="secondary">
              See the colours
            </ButtonLink>
          </>
        }
      />

      <Section id="colour" aria-labelledby="colour-title">
        <SectionHeading
          id="colour-title"
          title="Jet black throughout, navy only on touch"
          lead="Three depths of black carry the page. Navy appears when something is picked, hovered or pressed, and stays close to black. Soft white is kept for text and one main action per view."
        />
        <Swatches items={ground} />
        <div className="mt-12">
          <Swatches items={marks} />
        </div>
      </Section>

      <Section tone="soft" aria-labelledby="type-title">
        <SectionHeading
          id="type-title"
          title="One typeface, set wide for headings"
          lead="Archivo covers Turkish and English in a single file. IBM Plex Sans Arabic loads only on Arabic pages."
        />
        <ul className="divide-y divide-line border-y border-line">
          {type.map((row) => (
            <li key={row.name} className="grid items-baseline gap-x-8 gap-y-2 py-7 lg:grid-cols-[13rem_1fr]">
              <p className="text-small text-muted">
                <span className="block font-medium text-soft">{row.name}</span>
                {row.token}, {row.size}
              </p>
              <p className={`${row.className} font-[560] [font-stretch:112%]`}>{row.sample}</p>
            </li>
          ))}
          <li className="grid items-baseline gap-x-8 gap-y-2 py-7 lg:grid-cols-[13rem_1fr]">
            <p className="text-small text-muted">
              <span className="block font-medium text-soft">Lead and body</span>
              text-lead, 17 to 20px and text-body, 16px
            </p>
            <div className="max-w-2xl">
              <p className="text-lead">A floor is not a surface, it is a system.</p>
              <p className="mt-3 text-muted">
                Subbase, concrete, joints, coating and tolerance work together. Türkçe karakterler: ığüşöç İĞÜŞÖÇ.
              </p>
            </div>
          </li>
        </ul>
      </Section>

      <Section aria-labelledby="actions-title">
        <SectionHeading
          id="actions-title"
          title="Buttons and form fields"
          lead="Every target is at least 44px tall. Use one primary button per view."
        />
        <div className="grid gap-14 lg:grid-cols-2">
          <div className="flex flex-col gap-8">
            <div className="flex flex-wrap gap-3">
              <Button arrow>Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="quiet">Quiet</Button>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button size="lg" arrow>
                Primary large
              </Button>
              <Button size="lg" variant="secondary">
                Secondary large
              </Button>
              <Button size="lg" disabled>
                Disabled
              </Button>
            </div>
            <p>
              <a href="#cards" className="link-line">
                Text link
              </a>
            </p>
          </div>
          <div className="grid gap-6">
            <TextField id="ds-name" label="Name and surname" autoComplete="off" />
            <TextField
              id="ds-email"
              label="Email"
              type="email"
              autoComplete="off"
              defaultValue="info@"
              error="Enter a full email address, such as name@company.com."
            />
            <TextArea id="ds-details" label="Project details" hint="Floor area, load and traffic type." rows={3} />
          </div>
        </div>
      </Section>

      <Section id="cards" tone="jet" space="none" className="pb-section" aria-labelledby="cards-title">
        <SectionHeading
          id="cards-title"
          title="Cards join into one slab"
          lead="Cards share one block, separated by a thin saw-cut joint, the way a floor is divided. On hover, a level line runs across the card."
        />
        <Reveal>
          <Slab className="sm:grid-cols-2 lg:grid-cols-3">
            {expertiseNav.slice(0, 6).map((key) => (
              <div key={key} data-reveal className="grid">
                <LinkCard href={routes[key].en} title={text.routes[key]}>
                  {text.expertise[key]}
                </LinkCard>
              </div>
            ))}
          </Slab>
        </Reveal>
        <dl className="slab mt-10 overflow-hidden rounded-cut sm:grid-cols-3">
          {text.figures.map((figure, index) => (
            <Card key={figure.label} level={(index + 1) as 1 | 2 | 3}>
              <Figure {...figure} />
            </Card>
          ))}
        </dl>
      </Section>

      <Section tone="raised" aria-labelledby="space-title">
        <SectionHeading
          id="space-title"
          title="Spacing scales with the screen"
          lead="Three named steps set the rhythm of every page. Sections come in three tones: jet, soft and raised, which this band uses."
        />
        <ul className="grid gap-6">
          {spacing.map((step) => (
            <li key={step.name} className="grid items-center gap-x-8 gap-y-2 sm:grid-cols-[10rem_1fr]">
              <div className={`h-6 bg-control ${step.width}`} />
              <p>
                <span className="font-medium">{step.name}</span> <span className="text-muted">{step.use}</span>
              </p>
            </li>
          ))}
        </ul>
        <DatumLine className="mt-16" />
        <p className="mt-4 max-w-xl text-muted">
          The datum line, taken from laser levelling. It marks a level once per view and closes the footer.
        </p>
      </Section>
    </>
  );
}
