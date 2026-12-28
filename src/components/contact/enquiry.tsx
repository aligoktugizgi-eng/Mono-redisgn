"use client";

import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { TextArea, TextField } from "@/components/ui/field";
import type { ContactText } from "@/content/contact";
import { site } from "@/lib/site";
import { CopyButton } from "./copy-button";

/**
 * Where the form posts to, as JSON. Without it, the form cannot send anything by itself and says so: it prepares an
 * e-mail for the visitor to send. See "Enquiry form" in README.md.
 */
const service = process.env.NEXT_PUBLIC_ENQUIRY_URL;

const empty = { name: "", email: "", phone: "", subject: "", details: "", size: "", where: "", consent: false, picks: [] as string[] };
type Draft = typeof empty;
type Field = "name" | "email" | "subject" | "details" | "consent";
type State = "writing" | "sending" | "sent" | "failed" | "prepared";

/** Kept for this visit only, in the visitor's own browser. */
const memory = "enquiry";

/** What was typed or ticked before the scripts were there to hear it. */
const early = (form: HTMLFormElement): Partial<Draft> & Pick<Draft, "picks"> => {
  const data = new FormData(form);
  const picks = data.getAll("picks").map(String);
  data.delete("picks");
  const { consent, ...typed } = Object.fromEntries([...data].filter(([, value]) => value));
  return { ...typed, ...(consent && { consent: true }), picks };
};

interface EnquiryProps {
  text: ContactText;
  /** Subjects for visitors who come from a page, by the name in its address. */
  subjects: Record<string, string>;
}

export function Enquiry({ text, subjects }: EnquiryProps) {
  const { form, brief } = text;
  const [draft, setDraft] = useState(empty);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [state, setState] = useState<State>("writing");
  const fields = useRef<HTMLFormElement>(null);
  const result = useRef<HTMLHeadingElement>(null);
  const change = (part: Partial<Draft>) => setDraft((now) => ({ ...now, ...part }));

  // What was typed before, and what the visitor was looking at when they came here.
  useEffect(() => {
    let before: Partial<Draft> = {};
    try {
      before = JSON.parse(sessionStorage.getItem(memory) ?? "{}");
    } catch {
      // Storage can be switched off.
    }
    const { picks, ...typed } = early(fields.current!);
    const params = new URLSearchParams(location.search);
    const subject = subjects[params.get("about") ?? ""];
    setDraft((now) => ({ ...now, ...before, ...(subject && { subject }), ...typed, picks: [...new Set([...(before.picks ?? []), ...picks])] }));

    const n = Number(params.get("project"));
    if (!n || typed.subject) return;
    let current = true;
    void import("@/lib/projects").then(({ projects }) => {
      const project = projects.find((one) => one.n === n);
      if (current && project) setDraft((now) => ({ ...now, subject: text.like.replace("{name}", project.name) }));
    });
    return () => {
      current = false;
    };
  }, [subjects, text.like]);

  useEffect(() => {
    if (draft === empty) return;
    try {
      if (state === "sent") sessionStorage.removeItem(memory);
      else sessionStorage.setItem(memory, JSON.stringify(draft));
    } catch {
      // As above.
    }
  }, [draft, state]);

  useEffect(() => {
    if (state === "sent" || state === "prepared") result.current?.focus();
  }, [state]);

  const lines = brief.questions
    .map(({ title, options }, i) => {
      const picked = options.filter((option) => draft.picks.includes(`${i}:${option}`));
      if (!i) picked.unshift(...[draft.size && `${draft.size} ${brief.unit}`, draft.where].filter(Boolean));
      return picked.length ? `${title}: ${picked.join(", ")}` : "";
    })
    .filter(Boolean);
  const message = [draft.details.trim(), lines.join("\n")].filter(Boolean).join("\n\n");
  const signature = [draft.name, draft.email, draft.phone].map((part) => part.trim()).filter(Boolean).join("\n");
  const letter = `${message}\n\n${signature}`;
  const mail = `${site.email.href}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(letter.replaceAll("\n", "\r\n"))}`;

  const submit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const wrong: typeof errors = {};
    if (!draft.name.trim()) wrong.name = form.missing;
    if (!/^\S+@\S+\.\S{2,}$/.test(draft.email.trim())) wrong.email = draft.email.trim() ? form.badEmail : form.missing;
    if (!draft.subject.trim()) wrong.subject = form.missing;
    if (!message) wrong.details = form.missing;
    if (!draft.consent) wrong.consent = form.missingConsent;
    setErrors(wrong);
    const first = Object.keys(wrong)[0];
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }
    if (!service) {
      setState("prepared");
      return;
    }
    setState("sending");
    try {
      const { name, email, phone, subject } = draft;
      const answer = await fetch(service, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ name, email, phone, subject, message }),
      });
      setState(answer.ok ? "sent" : "failed");
    } catch {
      setState("failed");
    }
  };

  const field = (id: Field | "phone", label: string, needed: boolean) => ({
    id,
    name: id,
    label: needed ? `${label} *` : `${label} (${form.optional})`,
    required: needed,
    error: id === "phone" ? undefined : errors[id],
  });

  if (state === "sent" || state === "prepared") {
    const sent = state === "sent";
    return (
      <div className="animate-focus">
        <h2 ref={result} tabIndex={-1} className="max-w-2xl text-h2 outline-none">
          {sent ? form.sent : form.prepared}
        </h2>
        <p className="mt-4 max-w-2xl text-lead text-muted">{sent ? form.sentHint : form.preparedHint}</p>
        {!sent && (
          <>
            <div role="group" aria-label={form.preview} className="mt-10 max-w-3xl border-s border-soft ps-6 sm:ps-9">
              <p className="text-small text-muted" dir="ltr">
                {site.email.label}
              </p>
              <p className="mt-2 text-h3">{draft.subject}</p>
              <p className="mt-5 whitespace-pre-wrap text-soft/85 select-all">{letter}</p>
            </div>
            <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <ButtonLink href={mail} size="lg" arrow>
                {form.openMail}
              </ButtonLink>
              <CopyButton value={`${site.email.label}\n${draft.subject}\n\n${letter}`} label={form.copy} done={form.copied} failed={form.copyFailed} />
              <Button variant="quiet" size="lg" onClick={() => setState("writing")}>
                {form.edit}
              </Button>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <form ref={fields} noValidate onSubmit={submit} className="grid gap-x-20 gap-y-16 lg:grid-cols-[1fr_1.05fr]">
      <div>
        <h2 className="text-h2">{brief.title}</h2>
        <p className="mt-3 text-muted">{brief.text}</p>
        <div className="mt-9 grid gap-9">
          {brief.questions.map(({ title, hint, options }, i) => (
            <fieldset key={title} className="border-t border-line-strong pt-5">
              <legend className="float-start text-h3 font-[560] [font-stretch:112%]">{title}</legend>
              <p className="clear-both pt-1 text-small text-muted">{hint}</p>
              {!i && (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label className="relative block">
                    <span className="sr-only">{brief.size}</span>
                    <input
                      name="size"
                      inputMode="numeric"
                      value={draft.size}
                      onChange={(event) => change({ size: event.target.value })}
                      placeholder={brief.size}
                      className="block min-h-11 w-full rounded-cut border border-line-strong bg-jet-soft ps-4 pe-12 text-base transition-colors placeholder:text-muted hover:border-control focus:border-soft"
                    />
                    <span className="pointer-events-none absolute end-4 top-2.5 text-muted">{brief.unit}</span>
                  </label>
                  <label className="block">
                    <span className="sr-only">{brief.where}</span>
                    <input
                      name="where"
                      value={draft.where}
                      onChange={(event) => change({ where: event.target.value })}
                      placeholder={brief.where}
                      autoComplete="address-level2"
                      className="block min-h-11 w-full rounded-cut border border-line-strong bg-jet-soft px-4 text-base transition-colors placeholder:text-muted hover:border-control focus:border-soft"
                    />
                  </label>
                </div>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                {options.map((option) => {
                  const id = `${i}:${option}`;
                  const on = draft.picks.includes(id);
                  return (
                    <label
                      key={option}
                      className="flex min-h-11 cursor-pointer items-center rounded-cut border border-line-strong px-4 text-small font-medium text-muted transition-colors select-none hover:border-control hover:text-soft has-checked:border-soft has-checked:bg-soft has-checked:text-jet has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-soft"
                    >
                      <input
                        type="checkbox"
                        name="picks"
                        value={id}
                        checked={on}
                        onChange={() => change({ picks: on ? draft.picks.filter((item) => item !== id) : [...draft.picks, id] })}
                        className="sr-only"
                      />
                      {option}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>
      </div>

      <div className="lg:sticky lg:top-[min(7rem,calc(100svh-54rem))] lg:self-start">
        <h2 className="text-h2">{form.title}</h2>
        <p className="mt-3 text-muted">{form.text}</p>
        <div className="mt-9 grid gap-6">
          <TextField {...field("name", form.name, true)} value={draft.name} onChange={(event) => change({ name: event.target.value })} autoComplete="name" />
          <div className="grid gap-6 sm:grid-cols-2">
            <TextField {...field("email", form.email, true)} type="email" dir="ltr" value={draft.email} onChange={(event) => change({ email: event.target.value })} autoComplete="email" spellCheck={false} className="rtl:text-right" />
            <TextField {...field("phone", form.phone, false)} type="tel" dir="ltr" value={draft.phone} onChange={(event) => change({ phone: event.target.value })} autoComplete="tel" className="rtl:text-right" />
          </div>
          <TextField {...field("subject", form.subject, true)} value={draft.subject} onChange={(event) => change({ subject: event.target.value })} />
          <TextArea {...field("details", form.details, true)} hint={form.detailsHint} rows={6} value={draft.details} onChange={(event) => change({ details: event.target.value })} />
          {lines.length > 0 && <p className="-mt-2 border-s border-line-strong ps-4 text-small whitespace-pre-line text-soft/80">{lines.join("\n")}</p>}
          <div>
            <label className="flex cursor-pointer items-start gap-4 text-small text-muted">
              <input
                id="consent"
                name="consent"
                type="checkbox"
                checked={draft.consent}
                onChange={(event) => change({ consent: event.target.checked })}
                aria-invalid={errors.consent ? true : undefined}
                aria-describedby={errors.consent && "consent-note"}
                required
                className="mt-0.5 size-6 shrink-0 cursor-pointer appearance-none rounded-cut border border-control bg-jet-soft bg-center bg-no-repeat transition-colors checked:border-soft checked:bg-soft checked:bg-[url(/images/tick.svg)] aria-invalid:border-error"
              />
              <span className="pt-0.5">{form.consent} *</span>
            </label>
            {errors.consent && (
              <p id="consent-note" className="mt-2 text-small text-error">
                {errors.consent}
              </p>
            )}
          </div>
          <div>
            <Button type="submit" size="lg" arrow disabled={state === "sending"} className="w-full sm:w-auto">
              {service ? (state === "sending" ? form.sending : form.send) : form.prepare}
            </Button>
            {!service && <p className="mt-4 max-w-prose text-small text-muted">{form.prepareHint}</p>}
            {state === "failed" && (
              <div role="alert" className="mt-5">
                <p className="text-error">{form.failed}</p>
                <a href={mail} className="mt-2 inline-flex min-h-11 items-center font-medium link-line">
                  {form.openMail}
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}
