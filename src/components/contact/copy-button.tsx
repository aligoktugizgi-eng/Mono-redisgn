"use client";

import clsx from "clsx";
import { useEffect, useState } from "react";
import { buttonStyles } from "@/components/ui/button";

interface CopyButtonProps {
  value: string;
  label: string;
  done: string;
  failed: string;
  className?: string;
}

/** Copies a text and says whether that worked. */
export function CopyButton({ value, label, done, failed, className }: CopyButtonProps) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 3200);
    return () => clearTimeout(timer);
  }, [state]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setState("done");
    } catch {
      setState("failed");
    }
  };
  return (
    <button type="button" onClick={copy} className={clsx(buttonStyles({ variant: "secondary", size: "lg" }), className)}>
      <span aria-live="polite">{{ idle: label, done, failed }[state]}</span>
    </button>
  );
}
