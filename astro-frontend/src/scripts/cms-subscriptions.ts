export const cmsPreview = import.meta.env.PUBLIC_CMS_NOTIFICATIONS === "true";

export async function cmsSubscription(
  action: "key" | "subscribe" | "status" | "remove",
  subscription?: PushSubscription,
) {
  if (!cmsPreview || location.origin !== "https://cms-preview.pompeichurch.in")
    throw new Error("CMS preview only");
  const response = await fetch("/api/cms-subscriptions/", {
    method: "POST",
    redirect: "error",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, subscription }),
  });
  if (!response.ok)
    throw new Error("Unable to update this notification subscription.");
  return response.json();
}
