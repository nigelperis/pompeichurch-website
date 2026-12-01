import { SITE_URL } from "../constants";
import { sendEmail } from "../utils/send-email";
import { sendPushNotification } from "../utils/send-push-notifications";

const STRAPI_URL =
  process.env.STRAPI_URL || "https://strapi.pompeichurch.in";

const mediaFields: Record<string, string> = {
  "api::event.event": "eventImage",
  "api::obituary.obituary": "image",
  "api::parishioners-achievement.parishioners-achievement":
    "achieverImage",
  "api::pompeichem-falkem.pompeichem-falkem": "coverImage",
  "api::upcoming-event.upcoming-event": "eventImage",
};

function getPublisherName(entry: any): string {
  const publisher = entry.updatedBy || entry.createdBy;
  if (!publisher) return "Unknown";

  const name = `${publisher.firstname || publisher.firstName || ""} ${publisher.lastname || publisher.lastName || ""
    }`.trim();

  return name || publisher.username || publisher.email || "Unknown";
}

function getMediaUrl(media: any): string | null {
  return media?.url ? new URL(media.url, STRAPI_URL).toString() : null;
}

async function notifyEvent(entry: any) {
  const eventLink = `${SITE_URL}/events/${entry.slug}`;
  const subject = `📅 New Event Published: ${entry.englishTitle}`;
  const html = `
    <h2>New Event Published</h2>
    <ul>
      <li><strong>English Title:</strong> ${entry.englishTitle}</li>
      <li><strong>Konkani Title:</strong> ${entry.konkaniTitle}</li>
      <li><strong>Event Date:</strong> ${entry.eventDate}</li>
      <li><strong>English Short Description:</strong> ${entry.shortDescriptionEn || "N/A"
    }</li>
      <li><strong>Konkani Short Description:</strong> ${entry.shortDescriptionKok || "N/A"
    }</li>
      ${entry.facebookLink
      ? `<li><strong>Facebook Link:</strong> <a href="${entry.facebookLink}">${entry.facebookLink}</a></li>`
      : ""
    }
      ${entry.instagramLink
      ? `<li><strong>Instagram Link:</strong> <a href="${entry.instagramLink}">${entry.instagramLink}</a></li>`
      : ""
    }
      <li><strong>View Event:</strong> <a href="${eventLink}">${eventLink}</a></li>
    </ul>
    <p><strong>Published By:</strong> ${getPublisherName(entry)}</p>
  `;

  await sendEmail({ subject, html });
  await sendPushNotification(strapi, {
    title: "📅New Event Added",
    body: entry.konkaniTitle,
    icon: "/church-logo.webp",
    image: getMediaUrl(entry.eventImage),
    data: { url: eventLink },
  });
}

async function notifyUpcomingEvent(entry: any) {
  const link = `${SITE_URL}?section=upcoming-events`;
  const filename = entry.eventImage?.name || null;
  const subject = "📢 New Upcoming Event Published";
  const html = `
    <h2>New Upcoming Event</h2>
    <ul>
      <li><strong>Event Date:</strong> ${entry.eventDate}</li>
      <li><strong>Event Name:</strong> ${filename}</li>
      <li><strong>View Upcoming Event:</strong> <a href="${link}">${link}</a></li>
    </ul>
    <p><strong>Published By:</strong> ${getPublisherName(entry)}</p>
  `;

  await sendEmail({ subject, html });
  await sendPushNotification(strapi, {
    title: "📢 New Upcoming Event Added",
    icon: "/church-logo.webp",
    image: getMediaUrl(entry.eventImage),
    data: { url: link },
  });
}

async function notifyObituary(entry: any) {
  const obituaryLink = `${SITE_URL}/obituary/${entry.slug}`;
  const subject = `🕊️ New Obituary: ${entry.englishName}`;
  const html = `
    <h2>New Obituary Published</h2>
    <ul>
      <li><strong>English Name:</strong> ${entry.englishName}</li>
      <li><strong>Konkani Name:</strong> ${entry.konkaniName}</li>
      <li><strong>Age:</strong> ${entry.age}</li>
      <li><strong>Date of Death:</strong> ${entry.dateOfDeath}</li>
      <li><strong>Relation:</strong> ${entry.relationType} ${entry.relationNameEn} / ${entry.relationNameKok}</li>
      <li><strong>Ward:</strong> ${entry.ward}</li>
      <li><strong>View Obituary:</strong> <a href="${obituaryLink}">${obituaryLink}</a></li>
    </ul>
    <p><strong>Published By:</strong> ${getPublisherName(entry)}</p>
  `;

  await sendEmail({ subject, html });
  await sendPushNotification(strapi, {
    title: "🕊️ Obituary Added",
    body: entry.konkaniName,
    icon: "/church-logo.webp",
    image: getMediaUrl(entry.image),
    data: { url: obituaryLink },
  });
}

async function notifyAchievement(entry: any) {
  const achievementLink = `${SITE_URL}/parishioners-achievements/${entry.slug}`;
  const subject = `🏆 New Achievement Published: ${entry.englishName}`;
  const html = `
    <h2>New Parishioner Achievement Published</h2>
    <ul>
      <li><strong>English Name:</strong> ${entry.englishName}</li>
      <li><strong>Konkani Name:</strong> ${entry.konkaniName}</li>
      <li><strong>English Achievement:</strong> ${entry.enAchievement || "N/A"}</li>
      <li><strong>Konkani Achievement:</strong> ${entry.kokAchievement || "N/A"}</li>
      <li><strong>View Achievement:</strong> <a href="${achievementLink}">${achievementLink}</a></li>
    </ul>
    <p><strong>Published By:</strong> ${getPublisherName(entry)}</p>
  `;

  await sendEmail({ subject, html });
  await sendPushNotification(strapi, {
    title: "🏆 New Achievement Added",
    body: entry.konkaniName,
    icon: "/church-logo.webp",
    image: getMediaUrl(entry.achieverImage),
    data: { url: achievementLink },
  });
}

function getPompeichemFalkemTitle(entry: any): string {
  const specialEditionTitle = (entry.specialEditionTitle ?? "").trim();
  if (specialEditionTitle) return specialEditionTitle;

  return (entry.magazineTitle ?? "").trim() || "Pompeichem Falkem";
}

async function notifyPompeichemFalkem(entry: any) {
  const link = `${SITE_URL}/pompeichem-falkem/${entry.slug}`;
  const title = getPompeichemFalkemTitle(entry);
  const formattedDate = new Date(entry.dateOfPublish)
    .toLocaleDateString("en-US", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
    .replace(/\//g, "-");
  const subject = `📖 New Pompeichem Falkem Published: ${title}`;
  const html = `
    <h2>New Pompeichem Falkem</h2>
    <ul>
      <li><strong>Title:</strong> ${title}</li>
      <li><strong>Date of Publish:</strong> ${formattedDate}</li>
      <li><strong>View:</strong> <a href="${link}">${link}</a></li>
    </ul>
    <p><strong>Published By:</strong> ${getPublisherName(entry)}</p>
  `;

  await sendEmail({ subject, html });
  await sendPushNotification(strapi, {
    title: "New Pompeichem Falkem Added",
    body: title,
    icon: "/church-logo.webp",
    image: getMediaUrl(entry.coverImage),
    data: { url: link },
  });
}

export async function sendFirstPublishNotifications(
  strapi: any,
  uid: string,
  documentId: string,
  locale?: string,
): Promise<void> {
  const entry = await strapi.documents(uid).findOne({
    documentId,
    ...(locale ? { locale } : {}),
    status: "published",
    populate: {
      [mediaFields[uid]]: true,
      createdBy: true,
      updatedBy: true,
    },
  });

  if (!entry) {
    throw new Error(`Published document ${uid} (${documentId}) was not found.`);
  }

  switch (uid) {
    case "api::event.event":
      await notifyEvent(entry);
      return;
    case "api::upcoming-event.upcoming-event":
      await notifyUpcomingEvent(entry);
      return;
    case "api::obituary.obituary":
      await notifyObituary(entry);
      return;
    case "api::parishioners-achievement.parishioners-achievement":
      await notifyAchievement(entry);
      return;
    case "api::pompeichem-falkem.pompeichem-falkem":
      await notifyPompeichemFalkem(entry);
      return;
    default:
      throw new Error(`No notification handler is configured for ${uid}.`);
  }
}
