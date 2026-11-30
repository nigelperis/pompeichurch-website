export const shareLink = () => {
  function init() {
    const buttons =
      document.querySelectorAll<HTMLButtonElement>(".share-button");

    if (!buttons) return;

    for (const button of buttons) {
      const payloadData = button.getAttribute("data-share-data");

      if (!payloadData) continue;

      const parsedPayloadData: ShareData = JSON.parse(payloadData);

      button.addEventListener("click", async () => {
        const shareData = { ...parsedPayloadData };
        if (shareData.url) {
          shareData.url = new URL(shareData.url, window.location.origin).href;
        }

        await navigator.share(shareData);
      });
    }
  }
  init();
};
