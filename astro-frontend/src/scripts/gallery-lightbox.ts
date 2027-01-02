import "photoswipe/style.css";
import PhotoSwipeLightbox from "photoswipe/lightbox";

export function initGalleryLightbox() {
  const lightbox = new PhotoSwipeLightbox({
    mainClass: "pswp--custom-icon-colors",
    gallery: ".masonry-grid",
    children: "a",
    pswpModule: () => import("photoswipe"),
  });

  lightbox.init();
}
