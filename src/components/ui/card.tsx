import clsx from "clsx";
import Link from "next/link";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { ArrowIcon } from "./icons";

type Level = 1 | 2 | 3;

const levels: Record<Level, string> = { 1: "bg-jet-soft", 2: "bg-jet-raised", 3: "bg-navy-1" };
const pad = "p-6 sm:p-7 lg:p-8";

/** Joins cards into one slab, separated by thin saw-cut joints. */
export function Slab({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return <div className={clsx("slab overflow-hidden rounded-cut", className)} {...props} />;
}

export function Card({ level = 1, className, ...props }: ComponentPropsWithoutRef<"div"> & { level?: Level }) {
  return <div className={clsx(levels[level], pad, className)} {...props} />;
}

interface LinkCardProps {
  href: string;
  title: ReactNode;
  children?: ReactNode;
  level?: Level;
  className?: string;
}

/** The whole card is one link. A level line runs across it on hover and focus. */
export function LinkCard({ href, title, children, level = 1, className }: LinkCardProps) {
  return (
    <Link
      href={href}
      className={clsx(
        levels[level],
        pad,
        "group/card relative flex min-h-52 flex-col justify-between gap-10 transition-colors duration-300 hover:bg-navy-2 focus-visible:outline-offset-[-4px]",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px origin-left scale-x-0 bg-soft transition-[scale] duration-500 ease-level group-hover/card:scale-x-100 group-focus-visible/card:scale-x-100 rtl:origin-right"
      />
      <span className="flex items-start justify-between gap-4">
        <h3 className="text-h3">{title}</h3>
        <ArrowIcon className="mt-1 shrink-0 text-muted transition-colors duration-300 group-hover/card:text-soft" />
      </span>
      {children && <span className="block max-w-prose text-muted">{children}</span>}
    </Link>
  );
}

/** Facts whose values may be words, one to a row, as on the data sheet of a material. */
export function DataSheet({ rows }: { rows: readonly (readonly [value: string, label: string])[] }) {
  return (
    <dl className="border-b border-line-strong">
      {rows.map(([value, label]) => (
        <div key={label} data-reveal className="flex flex-row-reverse items-baseline justify-between gap-6 border-t border-line-strong py-4">
          <dt className="max-w-[15rem] text-end text-small text-muted">{label}</dt>
          {/* A Latin unit keeps its place behind the number in Arabic. */}
          <dd data-reveal="figure" dir={/[a-z]/i.test(value) ? "ltr" : undefined} className="shrink-0 text-[clamp(1.375rem,1.2rem+0.8vw,1.875rem)] leading-tight font-[560] tabular-nums [font-stretch:112%]">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function Figure({ value, label, ...props }: { value: string; label: string } & ComponentPropsWithoutRef<"div">) {
  return (
    <div className="flex flex-col-reverse justify-end gap-2" {...props}>
      <dt className="text-small text-muted">{label}</dt>
      <dd data-reveal="figure" className="text-h2 font-[560] tabular-nums [font-stretch:112%]">{value}</dd>
    </div>
  );
}
