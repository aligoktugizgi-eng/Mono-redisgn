import Image from "next/image";

/**
 * The official white logo from monoblok.com.tr. The file is 300px wide,
 * so keep it at 150px or less to stay sharp on high-density screens.
 */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <Image
      src="/images/monoblok-logo-white.png"
      alt="Monoblok"
      width={300}
      height={77}
      unoptimized
      loading="eager"
      className={`h-auto w-[148px] ${className}`}
    />
  );
}
