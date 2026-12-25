export function homepageSchema(site: URL, name: string) {
  const churchId = new URL("#church", site).href;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Church",
        "@id": churchId,
        name,
        url: site.href,
        image: new URL("/church-hero.jpg", site).href,
        address: {
          "@type": "PostalAddress",
          addressLocality: "Gurpur Kaikamba",
          addressRegion: "Karnataka",
          addressCountry: "IN",
        },
      },
      {
        "@type": "WebSite",
        "@id": new URL("#website", site).href,
        name,
        url: site.href,
        inLanguage: ["en", "kok"],
        about: { "@id": churchId },
      },
    ],
  };
}
