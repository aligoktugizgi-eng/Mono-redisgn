/**
 * Temporary wordmark set in the site typeface.
 * Replace the contents with the official Monoblok logo: every use reads from this file.
 */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span
      dir="ltr"
      className={`inline-block text-[1.375rem] leading-none font-bold tracking-[-0.03em] [font-stretch:125%] ${className}`}
    >
      Monoblok
    </span>
  );
}
