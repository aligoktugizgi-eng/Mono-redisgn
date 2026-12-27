import clsx from "clsx";
import Link from "next/link";
import type { ReactNode } from "react";
import { Lamp } from "@/components/motion/marks";
import { ArrowIcon } from "./icons";
import { Photo } from "./photo";

interface PhotoCardProps {
  href: string;
  photo: string;
  title: ReactNode;
  children?: ReactNode;
  sizes: string;
  className?: string;
}

/** One link on a photograph. The camera moves in on hover and focus, and a level line runs across the top. */
export function PhotoCard({ href, photo, title, children, sizes, className }: PhotoCardProps) {
  return (
    <Link href={href} className={clsx("group/card relative isolate flex min-h-88 flex-col justify-end overflow-hidden p-6 focus-visible:outline-offset-[-4px] sm:p-7 lg:p-8", className)}>
      <Photo
        name={photo}
        sizes={sizes}
        className="-z-20 transition-transform duration-1200 ease-level group-hover/card:scale-106 group-focus-visible/card:scale-106"
      />
      <Lamp className="-z-15" />
      <span aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-t from-jet via-jet/55 via-40% to-jet/10" />
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px origin-left scale-x-0 bg-soft transition-[scale] duration-500 ease-level group-hover/card:scale-x-100 group-focus-visible/card:scale-x-100 rtl:origin-right"
      />
      <span className="flex items-end justify-between gap-4">
        <h3 className="text-h3">{title}</h3>
        <ArrowIcon className="mb-0.5 shrink-0 text-muted transition-[color,translate] duration-300 group-hover/card:translate-x-1 group-hover/card:text-soft rtl:group-hover/card:-translate-x-1" />
      </span>
      {children && <span className="mt-2 block max-w-prose text-soft/75">{children}</span>}
    </Link>
  );
}
