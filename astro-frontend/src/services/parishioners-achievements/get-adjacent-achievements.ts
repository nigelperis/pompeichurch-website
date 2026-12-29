import type { ParishionersAchievement } from "~/models/parishioners-achievement";
import { listParishionersAchievements } from "~/services/parishioners-achievements/list-achievements";

export async function getAdjacentAchievements(
  currentAchievement: ParishionersAchievement,
) {
  if (import.meta.env.PUBLIC_PAGES_PARISH_CONTENT === "true") {
    const { pagesAchievements } = await import("../pages-parish");
    const rows = await pagesAchievements();
    const index = rows.findIndex(
      (item) => item.slug === currentAchievement.slug,
    );
    return {
      prevAchievement: rows[index - 1],
      nextAchievement: index < 0 ? undefined : rows[index + 1],
    };
  }

  const { createdAt, id } = currentAchievement;

  const [prevResult, nextResult] = await Promise.all([
    listParishionersAchievements({
      pageSize: 1,
      sortBy: ["createdAt:asc", "id:asc"],
      filters: {
        $or: [
          { createdAt: { $gt: createdAt } },
          {
            createdAt: { $eq: createdAt },
            id: { $gt: id },
          },
        ],
      },
    }),
    listParishionersAchievements({
      pageSize: 1,
      sortBy: ["createdAt:desc", "id:desc"],
      filters: {
        $or: [
          { createdAt: { $lt: createdAt } },
          {
            createdAt: { $eq: createdAt },
            id: { $lt: id },
          },
        ],
      },
    }),
  ]);

  return {
    prevAchievement: prevResult.parishionersAchievements[0],
    nextAchievement: nextResult.parishionersAchievements[0],
  };
}
