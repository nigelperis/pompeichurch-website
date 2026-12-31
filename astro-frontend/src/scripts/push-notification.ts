import { cmsPreview, cmsSubscription } from "./cms-subscriptions";
import { strapiPost } from "~/helpers/strapi-post";
import { registerPush } from "./service-worker";
import { ROUTES } from "~/constants/strapi-endpoints";

interface SubscriptionCheckResponse {
  exists: boolean;
}

const checkBackendSubscription = async (): Promise<boolean> => {
  try {
    const registration = await navigator.serviceWorker.getRegistration("/");
    if (!registration) return false;
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) return false;
    if (cmsPreview)
      return (await cmsSubscription("status", subscription)).paired;
    const response = await strapiPost<SubscriptionCheckResponse>({
      endpoint: ROUTES.PUSH_NOTIFICATIONS_CHECK,
      body: { endpoint: subscription.endpoint },
    });

    return response?.exists ?? false;
  } catch (error) {
    console.error("Error checking subscription:", error);
    return false;
  }
};

export const pushNotification = async (): Promise<void> => {
  if (cmsPreview !== (location.hostname === "cms-preview.pompeichurch.in"))
    return;
  if (
    !("Notification" in window) ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    Notification.permission === "denied"
  )
    return;
  const prompt = document.getElementById("notification-prompt");
  const enableBtn = document.getElementById("enable-notifications");
  const dismissBtn = document.getElementById("dismiss-notifications");
  if (!prompt || !enableBtn || !dismissBtn) {
    return;
  }

  setTimeout(async () => {
    if (cmsPreview) {
      try {
        if (!(await cmsSubscription("key")).enabled) return;
      } catch {
        return;
      }
    }
    if (Notification.permission === "granted") {
      const hasActiveSubscription = await checkBackendSubscription();
      if (hasActiveSubscription) {
        return;
      }
    }
    const deferredUntil = parseInt(
      localStorage.getItem("notificationPromptDeferredUntil") || "0",
      10,
    );
    const now = Date.now();
    if (now < deferredUntil) {
      return;
    }
    const showPrompt = () => {
      prompt.classList.remove("hidden");
      void prompt.offsetHeight;
      prompt.classList.add("slide-in");
    };

    const hidePrompt = () => {
      prompt.classList.add("slide-out");
      setTimeout(() => {
        prompt.classList.add("hidden");
        prompt.classList.remove("slide-in", "slide-out");
      }, 500);
    };

    showPrompt();
    enableBtn.addEventListener("click", async () => {
      const permission = await Notification.requestPermission();
      if (permission === "granted") {
        const registered = await registerPush();
        if (registered) {
          alert("Thanks for enabling notifications!");
          hidePrompt();
        } else {
          alert(
            "Notifications could not be enabled. Please check browser and network settings.",
          );
        }
      } else {
        alert("Notifications permission denied.");
      }
    });
    dismissBtn.addEventListener("click", () => {
      const nextPromptTime = Date.now() + 2 * 24 * 60 * 60 * 1000; // 2 days
      localStorage.setItem(
        "notificationPromptDeferredUntil",
        nextPromptTime.toString(),
      );
      hidePrompt();
    });
  }, 5000);
};
