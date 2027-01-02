import type { Event } from "~/models/event";
import { listEvents } from "~/services/events/list-events";
import { EVENT_DEFAULT_SORT } from "~/constants/index";

export async function getAdjacentEvents(currentEvent: Event) {
  if (import.meta.env.PUBLIC_PAGES_EVENTS === "true") {
    const { pagesEvents } = await import("./pages-events");
    const events = await pagesEvents();
    const index = events.findIndex((event) => event.slug === currentEvent.slug);
    return {
      prevEvent: events[index - 1],
      nextEvent: index < 0 ? undefined : events[index + 1],
    };
  }
  const { eventDate, createdAt, id } = currentEvent;

  const [prevResult, nextResult] = await Promise.all([
    // Previous: closest newer event
    listEvents({
      pageSize: 1,
      fields: ["slug", "englishTitle", "konkaniTitle"],
      sortBy: ["eventDate:asc", "createdAt:asc", "id:asc"],
      filters: {
        $or: [
          { eventDate: { $gt: eventDate } },
          {
            eventDate: { $eq: eventDate },
            createdAt: { $gt: createdAt },
          },
          {
            eventDate: { $eq: eventDate },
            createdAt: { $eq: createdAt },
            id: { $gt: id },
          },
        ],
      },
    }),

    // Next: closest older event
    listEvents({
      pageSize: 1,
      fields: ["slug", "englishTitle", "konkaniTitle"],
      sortBy: EVENT_DEFAULT_SORT,
      filters: {
        $or: [
          { eventDate: { $lt: eventDate } },
          {
            eventDate: { $eq: eventDate },
            createdAt: { $lt: createdAt },
          },
          {
            eventDate: { $eq: eventDate },
            createdAt: { $eq: createdAt },
            id: { $lt: id },
          },
        ],
      },
    }),
  ]);

  return {
    prevEvent: prevResult.events[0],
    nextEvent: nextResult.events[0],
  };
}
