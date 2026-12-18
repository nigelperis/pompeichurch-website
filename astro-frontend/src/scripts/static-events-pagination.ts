import { Locale } from "~/enums/locale";
import { ITEMS_PER_PAGE } from "~/constants/index";
import { listEvents } from "~/services/events/list-events";

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function validPage(value: number, pageCount: number): number {
  if (!Number.isInteger(value) || value < 1) return 1;
  return Math.min(value, Math.max(pageCount, 1));
}

function eventCardHtml(event: any, locale: Locale): string {
  const title =
    locale === Locale.KOK
      ? event.konkaniTitle || event.englishTitle
      : event.englishTitle;
  const description =
    locale === Locale.KOK
      ? event.shortDescriptionKok || event.shortDescriptionEn || ""
      : event.shortDescriptionEn || event.shortDescriptionKok || "";
  const baseUrl = import.meta.env.PUBLIC_STRAPI_URL;
  const imageUrl = event.eventImage?.url
    ? new URL(event.eventImage.url, baseUrl).toString()
    : "https://placehold.co/600x400";
  const eventUrl =
    locale === Locale.KOK
      ? `/kok/events/${event.slug}/`
      : `/events/${event.slug}/`;
  const moreLabel = locale === Locale.KOK ? "ಚದರ್" : "Read More";
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `${title} ${window.location.origin}${eventUrl}`,
  )}`;

  return `
    <div id="${escapeHtml(event.slug)}" class="flex flex-col border border-gray-200 scroll-mt-24">
      <div class="event-image w-full">
        <img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(title)}"
          width="${escapeHtml(event.eventImage?.width || 600)}"
          height="${escapeHtml(event.eventImage?.height || 400)}"
          loading="lazy" class="object-fit aspect-[1.2/0.7] duration-700 ease-in-out">
      </div>
      <div class="relative p-4 flex flex-col grow">
        <div class="flex flex-col gap-2 grow pb-12">
          <p class="text-xl font-bold text-slate-900">${escapeHtml(title)}</p>
          <p class="pb-4 text-justify text-base text-slate-700">${escapeHtml(description)}</p>
        </div>
        <div class="absolute bottom-4 left-4 right-4 flex justify-between items-center">
          <a href="${escapeHtml(eventUrl)}" class="font-medium text-natgeo-red underline">
            ${escapeHtml(moreLabel)}<span class="sr-only"> about ${escapeHtml(title)}</span>
          </a>
          <a href="${escapeHtml(whatsappUrl)}" target="_blank" rel="noopener noreferrer"
            aria-label="Share on WhatsApp" class="inline-flex h-10 w-10 items-center justify-center">
            WhatsApp
          </a>
        </div>
      </div>
    </div>`;
}

async function init() {
  const root = document.querySelector<HTMLElement>("[data-static-events-pagination]");
  if (!root) return;

  const locale =
    root.dataset.locale === Locale.KOK ? Locale.KOK : Locale.EN;
  const associationSlug = root.dataset.associationSlug || undefined;
  const params = new URLSearchParams(window.location.search);
  const requestedPage = Number(params.get("p") || "1");
  if (requestedPage <= 1) return;

  root.setAttribute("aria-busy", "true");

  const { events, pagination } = await listEvents({
    page: requestedPage,
    pageSize: ITEMS_PER_PAGE,
    filters: associationSlug
      ? { "association.slug": { $eq: associationSlug } }
      : undefined,
  });

  const currentPage = validPage(requestedPage, pagination.pageCount);
  const grid = root.querySelector<HTMLElement>(".grid");
  if (grid) {
    grid.innerHTML = events
      .map((event) => eventCardHtml(event, locale))
      .join("");
  }

  const title = document.querySelector("h1");
  if (title) {
    title.setAttribute("data-current-page", String(currentPage));
  }

  const links = root.querySelectorAll<HTMLAnchorElement>(
    "[data-pagination-root] a[href]",
  );
  links.forEach((link) => {
    const href = new URL(
      link.getAttribute("href") || "/",
      window.location.origin,
    );
    if (href.searchParams.has("p")) {
      const page = Number(href.searchParams.get("p"));
      link.classList.toggle(
        "bg-natgeo-yellow",
        page === currentPage,
      );
      link.classList.toggle(
        "font-medium",
        page === currentPage,
      );
    }
  });

  const pageTitle = locale === Locale.KOK ? "ಘಡಿತಾಂ" : "Events";
  document.title =
    currentPage > 1 ? `Page ${currentPage} | ${pageTitle}` : pageTitle;

  root.removeAttribute("aria-busy");
}

void init();
