import { dictionaries } from "@/lib/dictionary";
import { site } from "@/lib/site";

const { address } = dictionaries.tr.footer;
const company = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${site.url}/#organization`,
  name: "Monoblok",
  url: `${site.url}/`,
  logo: `${site.url}/apple-icon.png`,
  telephone: site.phone.label,
  email: site.email.label,
  address: { "@type": "PostalAddress", streetAddress: address.slice(0, 2).join(", "), addressLocality: "Ataşehir", addressRegion: "İstanbul", addressCountry: "TR" },
};

/** The company in a form that search engines read. It says no more than the contact page does. */
export function CompanyData() {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(company) }} />;
}
