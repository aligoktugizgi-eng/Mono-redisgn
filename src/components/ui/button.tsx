import clsx from "clsx";
import Link from "next/link";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { ArrowIcon } from "./icons";

type Variant = "primary" | "secondary" | "quiet";
type Size = "md" | "lg";

interface StyleProps {
  variant?: Variant;
  size?: Size;
  /** Adds the forward arrow. It mirrors itself in Arabic. */
  arrow?: boolean;
  children: ReactNode;
}

const variants: Record<Variant, string> = {
  primary: "bg-soft text-jet hover:bg-soft/85 active:bg-soft/75",
  secondary: "border border-control text-soft hover:border-soft hover:bg-navy-2 active:bg-navy-3",
  quiet: "text-soft hover:bg-navy-2 active:bg-navy-3",
};

const sizes: Record<Size, string> = {
  md: "min-h-11 px-5 py-2.5 text-[0.9375rem]",
  // Narrower on the smallest phones, where the longest label would otherwise break.
  lg: "min-h-13 px-5 py-3 text-base min-[22rem]:px-7",
};

export function buttonStyles({ variant = "primary", size = "md" }: Pick<StyleProps, "variant" | "size"> = {}) {
  return clsx(
    "group/button inline-flex items-center justify-center gap-3 rounded-cut text-center font-medium leading-tight",
    "transition-[color,background-color,border-color,scale] duration-200 ease-out active:scale-[0.975] active:duration-75 disabled:pointer-events-none disabled:opacity-45",
    variants[variant],
    sizes[size],
  );
}

function Content({ arrow, children }: Pick<StyleProps, "arrow" | "children">) {
  return (
    <>
      {children}
      {arrow && (
        <ArrowIcon className="shrink-0 transition-[translate] duration-200 group-hover/button:translate-x-1 rtl:group-hover/button:-translate-x-1" />
      )}
    </>
  );
}

export function Button({
  variant,
  size,
  arrow,
  className,
  children,
  type = "button",
  ...props
}: StyleProps & ComponentPropsWithoutRef<"button">) {
  return (
    <button type={type} className={clsx(buttonStyles({ variant, size }), className)} {...props}>
      <Content arrow={arrow}>{children}</Content>
    </button>
  );
}

export function ButtonLink({
  variant,
  size,
  arrow,
  className,
  children,
  ...props
}: StyleProps & ComponentPropsWithoutRef<typeof Link>) {
  return (
    <Link className={clsx(buttonStyles({ variant, size }), className)} {...props}>
      <Content arrow={arrow}>{children}</Content>
    </Link>
  );
}
