const origin = "https://cms-preview.pompeichurch.in";
function escape(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
export function publicationNotice(folder, id, d, publisher) {
  const fields = [];
  const row = (label, value, link = false) => {
    const text = value ?? "N/A";
    fields.push({ label, text, link: link && /^https?:\/\//i.test(text) });
  };
  let route, subject, heading, kind, title, pushBody, view;
  switch (folder) {
    case "events":
      route = "events";
      title = d.englishTitle;
      pushBody = d.konkaniTitle;
      subject = "📅 New Event Published: " + title;
      heading = "New Event Published";
      kind = "📅New Event Added";
      view = "View Event";
      row("English Title", title);
      row("Konkani Title", pushBody);
      row("Event Date", d.eventDate);
      row("English Short Description", d.shortDescriptionEn || "N/A");
      row("Konkani Short Description", d.shortDescriptionKok || "N/A");
      if (d.facebookLink) row("Facebook Link", d.facebookLink, true);
      if (d.instagramLink) row("Instagram Link", d.instagramLink, true);
      break;
    case "obituaries":
      route = "obituary";
      title = d.englishName;
      pushBody = d.konkaniName;
      subject = "🕊️ New Obituary: " + title;
      heading = "New Obituary Published";
      kind = "🕊️ Obituary Added";
      view = "View Obituary";
      row("English Name", title);
      row("Konkani Name", pushBody);
      row("Age", d.age);
      row("Date of Death", d.dateOfDeath);
      row(
        "Relation",
        [
          d.relationType,
          [d.relationNameEn, d.relationNameKok].filter(Boolean).join(" / "),
        ]
          .filter(Boolean)
          .join(" ") || "N/A",
      );
      row("Ward", d.ward);
      break;
    case "achievements":
      route = "parishioners-achievements";
      title = d.englishName;
      pushBody = d.konkaniName;
      subject = "🏆 New Achievement Published: " + title;
      heading = "New Parishioner Achievement Published";
      kind = "🏆 New Achievement Added";
      view = "View Achievement";
      row("English Name", title);
      row("Konkani Name", pushBody);
      row("English Achievement", d.enAchievement || "N/A");
      row("Konkani Achievement", d.kokAchievement || "N/A");
      break;
    case "upcoming-events":
      title = d.title;
      pushBody = "";
      subject = "📢 New Upcoming Event Published";
      heading = "New Upcoming Event";
      kind = "📢 New Upcoming Event Added";
      view = "View Upcoming Event";
      row("Event Date", d.eventDate);
      row("Event Name", title);
      break;
    case "pompeichem-falkem":
      route = folder;
      title =
        d.specialEditionTitle?.trim() ||
        d.magazineTitle?.trim() ||
        d.issueName ||
        "Pompeichem Falkem";
      pushBody = title;
      subject = "📖 New Pompeichem Falkem Published: " + title;
      heading = "New Pompeichem Falkem";
      kind = "New Pompeichem Falkem Added";
      view = "View";
      row("Title", title);
      row(
        "Date of Publish",
        d.dateOfPublish.replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$2-$3-$1"),
      );
      break;
    default:
      throw Error("Unknown publication type");
  }
  const path = route
    ? "/" + route + "/" + encodeURIComponent(id) + "/"
    : "/?section=upcoming-events";
  row(view, origin + path, true);
  const html =
    "<h2>" +
    heading +
    "</h2><ul>" +
    fields
      .map(({ label, text, link }) => {
        const value = escape(text);
        return (
          "<li><strong>" +
          label +
          ":</strong> " +
          (link ? '<a href="' + value + '">' + value + "</a>" : value) +
          "</li>"
        );
      })
      .join("") +
    "</ul><p><strong>Published By:</strong> " +
    escape(publisher) +
    "</p>";
  return {
    item: folder + "/" + id,
    kind,
    title,
    path,
    pushBody,
    subject,
    html,
    details:
      fields
        .slice(0, -1)
        .map(({ label, text }) => label + ": " + text)
        .join("\n") +
      "\nPublished By: " +
      publisher,
    image:
      d.cover ||
      d.portrait ||
      (/\.(png|jpe?g|webp|avif)$/i.test(d.media || "") ? d.media : undefined),
  };
}
