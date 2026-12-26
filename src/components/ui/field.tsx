import clsx from "clsx";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

const control =
  "block w-full rounded-cut border border-control bg-jet-soft px-4 py-3 text-base text-soft placeholder:text-muted " +
  "transition-colors hover:border-muted focus:border-soft aria-invalid:border-error";

interface FieldProps {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
}

function Field({ id, label, hint, error, children }: FieldProps & { children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-small font-medium">
        {label}
      </label>
      {children}
      {(error ?? hint) && (
        <p id={`${id}-note`} className={clsx("mt-2 text-small", error ? "text-error" : "text-muted")}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

const describe = ({ id, hint, error }: FieldProps) => ({
  id,
  "aria-invalid": error ? true : undefined,
  "aria-describedby": (error ?? hint) ? `${id}-note` : undefined,
});

export function TextField({
  label,
  hint,
  error,
  id,
  className,
  ...props
}: FieldProps & Omit<ComponentPropsWithoutRef<"input">, "id">) {
  const field = { id, label, hint, error };
  return (
    <Field {...field}>
      <input className={clsx(control, "min-h-12", className)} {...describe(field)} {...props} />
    </Field>
  );
}

export function TextArea({
  label,
  hint,
  error,
  id,
  className,
  ...props
}: FieldProps & Omit<ComponentPropsWithoutRef<"textarea">, "id">) {
  const field = { id, label, hint, error };
  return (
    <Field {...field}>
      <textarea rows={5} className={clsx(control, "resize-y", className)} {...describe(field)} {...props} />
    </Field>
  );
}
