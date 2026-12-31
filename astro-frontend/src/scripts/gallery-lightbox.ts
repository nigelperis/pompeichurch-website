import Masonry from "masonry-layout";
import "photoswipe/style.css";
import PhotoSwipeLightbox from "photoswipe/lightbox";
import imagesLoaded from "imagesloaded";

export const masonry = () => {
  const masonryGrid = document.querySelector<HTMLDivElement>(".masonry-grid");
  if (!masonryGrid) return;

  const masonryInstance = new Masonry(masonryGrid, {
    itemSelector: ".masonry-grid-item",
    resize: true,
    percentPosition: true,
    transitionDuration: 300,
  });

  imagesLoaded(masonryGrid).on("always", () => masonryInstance.layout?.());

  const lightbox = new PhotoSwipeLightbox({
    mainClass: "pswp--custom-icon-colors",
    gallery: ".masonry-grid",
    children: "a",
    pswpModule: () => import("photoswipe"),
  });

  lightbox.init();
};
