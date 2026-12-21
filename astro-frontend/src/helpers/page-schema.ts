interface PageMetadata {
  path: string;
  url: string;
  site: URL;
  lang: string;
  title: string;
  description: string;
  image: string;
  article?: { publishedAt?: string; updatedAt?: string };
}

const pageTypes: Record<string, string> = {
  "/contact": "ContactPage",
  "/parish-history": "AboutPage",
  "/gallery": "ImageGallery",
  "/centenary-hall": "Place",
  "/pompei-sabha-bhavan": "Place",
};

export function pageSchema(page: PageMetadata) {
  const type = page.article ? "Article" : pageTypes[page.path];
  if (!type) return;
  const church = { "@id": new URL("#church", page.site).href };
  const metadata = {
    "@context": "https://schema.org",
    "@type": type,
    url: page.url,
    image: page.image,
    description: page.description,
  };
  if (page.article) {
    return {
      ...metadata,
      headline: page.title,
      inLanguage: page.lang,
      datePublished: page.article.publishedAt || undefined,
      dateModified: page.article.updatedAt || undefined,
      publisher: { "@id": new URL("#organization", page.site).href },
      mainEntityOfPage: { "@id": `${page.url}#webpage` },
    };
  }
  if (type === "Place") {
    return { ...metadata, name: page.title, containedInPlace: church };
  }
  return {
    ...metadata,
    "@id": `${page.url}#webpage`,
    name: page.title,
    inLanguage: page.lang,
    about: church,
  };
}
