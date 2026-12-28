import clsx from "clsx";
import { Reveal } from "@/components/motion/marks";
import { Compare } from "@/components/sections/compare";
import { Gallery } from "@/components/sections/gallery";
import { PhotoBand } from "@/components/sections/photo-band";
import { Points } from "@/components/sections/points";
import { RecordedProjects } from "@/components/sections/recorded-projects";
import { Rows } from "@/components/sections/rows";
import { Showcase } from "@/components/sections/showcase";
import { Steps } from "@/components/sections/steps";
import { SupplyLine } from "@/components/sections/supply-line";
import type { FinishName } from "@/components/three/marking/finishes";
import { Statement } from "@/components/three/marking/statement";
import { DataSheet, Figure } from "@/components/ui/card";
import { Faq } from "@/components/ui/faq";
import { PhotoCard } from "@/components/ui/photo-card";
import { Picture } from "@/components/ui/picture";
import { Container, Section } from "@/components/ui/section";
import { comparison, expertiseLabels, expertiseText } from "@/content/expertise";
import { dictionaries } from "@/lib/dictionary";
import { partners, partnerText } from "@/lib/partners";
import { expertisePhoto, galleries, stepPhotos, testPhotos } from "@/lib/photos";
import { recorded } from "@/lib/project-search";
import { expertiseNav, partnerIds, partnerPath, routes, type ExpertiseKey, type Locale } from "@/lib/routes";

/** The floor under the opening statement is finished as the page describes. */
const finish: Record<ExpertiseKey, FinishName> = {
  concrete: "trowelled",
  coating: "poured",
  xcoat: "sealed",
  polishing: "polished",
  levelling: "levelled",
  testing: "worn",
  maintenance: "battered",
};

/** The pages whose closing statement is their own, and the picture it stands on. */
const statementPhoto: Partial<Record<ExpertiseKey, string>> = {
  concrete: "warehouse",
  xcoat: "xcoat-hall",
  polishing: "polished-concrete",
  testing: "instruments",
};

/** The floor these two services find. Both leave the same one behind. */
const found: Partial<Record<ExpertiseKey, string>> = { levelling: "floor-uneven", maintenance: "floor-worn" };

const floor = (picture: string) => <Picture src={`/images/${picture}.webp`} alt="" fill sizes="(orientation: portrait) 180vw, 100vw" draggable={false} className="object-cover" />;

/** One column for each product line, or two rows for five of them. */
const productColumns: Record<number, string> = { 1: "", 2: "md:grid-cols-2", 3: "md:grid-cols-3", 5: "md:grid-cols-6 md:*:col-span-2 md:*:nth-[-n+2]:col-span-3" };

/** What follows the film on the page of a service: the texts, steps and data of monoblok.com.tr. */
export function ExpertiseDetails({ locale, id }: { locale: Locale; id: ExpertiseKey }) {
  const { title, lead, data, steps, points, uses, tests, questions, statement } = expertiseText[locale][id];
  const labels = expertiseLabels[locale];
  const names = dictionaries[locale].routes;
  const pair = comparison[locale];
  const products = partnerIds.filter((partner) => partners[partner].expertise === id);
  const gallery = galleries[id];
  const next = expertiseNav[(expertiseNav.indexOf(id) + 1) % expertiseNav.length]!;
  const heading = (text: string, element: string) => (
    <Reveal>
      <h2 id={element} data-reveal="lines" className="mb-10 max-w-3xl text-h2 lg:mb-14">
        {text}
      </h2>
    </Reveal>
  );

  return (
    <>
      <Section aria-labelledby="about" className="relative isolate">
        <Statement finish={finish[id]}>
          <h2 id="about" data-words className="max-w-5xl text-h1">
            {title}
          </h2>
        </Statement>
        <Reveal className="mt-10 grid items-end gap-x-16 gap-y-12 lg:mt-14 lg:grid-cols-[1.2fr_1fr]">
          <p data-reveal className="max-w-2xl text-lead text-soft/85">
            {lead}
          </p>
          {data &&
            (data.every(([value]) => value.length < 5) ? (
              <dl className="grid gap-x-8 gap-y-7 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
                {data.map(([value, label]) => (
                  <Figure key={label} data-reveal value={value} label={label} />
                ))}
              </dl>
            ) : (
              <DataSheet rows={data} />
            ))}
        </Reveal>
      </Section>

      {tests && (
        <Section aria-labelledby="tests" tone="soft">
          {heading(labels.tests, "tests")}
          <Showcase items={tests.map(([name, note, text], i) => ({ title: name, note, text, photo: testPhotos[i]! }))} />
        </Section>
      )}

      <Section aria-labelledby="steps">
        {heading(steps.title, "steps")}
        {id === "testing" ? (
          <SupplyLine items={steps.items} />
        ) : id === "maintenance" ? (
          <Rows items={steps.items} />
        ) : (
          <Steps items={steps.items} photos={stepPhotos[id]} />
        )}
      </Section>

      {(id === "levelling" || id === "maintenance") && (
        <section aria-labelledby="compare">
          <Container className="pb-10 lg:pb-14">
            <Reveal className="grid gap-x-16 gap-y-5 lg:grid-cols-[1.2fr_1fr] lg:items-end">
              <h2 id="compare" data-reveal="lines" className="max-w-2xl text-h2">
                {pair[id][0]}
              </h2>
              <p data-reveal className="max-w-prose text-muted">
                {pair[id][1]} {pair.note}
              </p>
            </Reveal>
          </Container>
          <Compare before={floor(found[id]!)} after={floor("floor-renewed")} labels={pair} />
        </section>
      )}

      {/* The three points of the maintenance page are its three steps. */}
      {points && id !== "maintenance" && (
        <Section aria-labelledby="points" tone="soft">
          <p id="points" className="mb-6 text-lead text-muted">
            {labels.points}
          </p>
          <Points items={points} />
        </Section>
      )}

      {statementPhoto[id] && <PhotoBand photo={statementPhoto[id]} title={statement} />}

      {uses && (
        <Section aria-labelledby="uses">
          {heading(labels.uses, "uses")}
          <SupplyLine items={uses} />
        </Section>
      )}

      {gallery && (
        <Section aria-labelledby="gallery" space={uses ? "none" : "normal"} className={uses && "pb-section"}>
          {heading(labels.gallery, "gallery")}
          <Gallery photos={gallery} />
        </Section>
      )}

      {questions && (
        <Section aria-labelledby="questions">
          <div className="grid gap-x-16 lg:grid-cols-[1fr_1.5fr]">
            {heading(questions.title, "questions")}
            <Faq items={questions.items} />
          </div>
        </Section>
      )}

      {products.length > 0 && (
        <Section aria-labelledby="products" tone="soft">
          {heading(labels.products, "products")}
          <Reveal>
            <ul className={clsx("slab joints rounded-cut", productColumns[products.length])}>
              {products.map((partner) => {
                const { name, short } = partnerText[locale][partner];
                return (
                  <li key={partner} data-reveal="picture" className="grid">
                    <PhotoCard href={partnerPath(partner, locale)} photo={`partners/${partner}`} title={name} sizes={`(min-width: 48rem) ${products.length > 1 ? 60 : 100}vw, 150vw`}>
                      {short}
                    </PhotoCard>
                  </li>
                );
              })}
            </ul>
          </Reveal>
        </Section>
      )}

      {recorded.includes(id) && (
        <Section>
          <RecordedProjects locale={locale} system={id} />
        </Section>
      )}

      <PhotoCard
        href={routes[next][locale]}
        photo={expertisePhoto[next]}
        title={<span className="text-h1">{names[next]}</span>}
        sizes="(orientation: portrait) 180vw, 100vw"
        className="min-h-[min(70svh,38rem)] px-edge! lg:pb-14"
      >
        {labels.next}
      </PhotoCard>
    </>
  );
}
