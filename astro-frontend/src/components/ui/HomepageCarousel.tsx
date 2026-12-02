import React, { useCallback, useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { WheelGesturesPlugin } from "embla-carousel-wheel-gestures";
import PhotoSwipeLightbox from "photoswipe/lightbox";
import "photoswipe/style.css";
import { cn } from "~/helpers/cn";

interface CarouselSlide {
  id: number;
  title: string;
  image: string;
  alt?: string;
  width?: number;
  height?: number;
}

interface CarouselSlideImageProps {
  slide: CarouselSlide;
  loading: "eager" | "lazy";
  fetchPriority: "high" | "auto";
}

interface HomepageCarouselProps {
  slides: CarouselSlide[];
  autoplay?: boolean;
  autoplayDelay?: number;
  className?: string;
}

function CarouselSlideImage({
  slide,
  loading,
  fetchPriority,
}: CarouselSlideImageProps) {
  const imageRef = React.useRef<HTMLImageElement>(null);
  const [loadedImage, setLoadedImage] = useState<string | null>(null);
  const isLoaded = loadedImage === slide.image;

  useEffect(() => {
    const image = imageRef.current;
    if (image?.complete && image.naturalWidth > 0) {
      setLoadedImage(slide.image);
    }
  }, [slide.image]);

  return (
    <>
      {!isLoaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-gray-300"
        />
      )}
      <img
        ref={imageRef}
        src={slide.image}
        alt={slide.alt || slide.title}
        className={cn(
          "h-full w-full object-cover transition-opacity duration-200",
          isLoaded ? "opacity-100" : "opacity-0",
        )}
        width={slide.width || 1200}
        height={slide.height || 800}
        loading={loading}
        fetchPriority={fetchPriority}
        onLoad={() => setLoadedImage(slide.image)}
        onError={() =>
          console.error("Failed to load carousel image:", slide.image)
        }
      />
    </>
  );
}

export const HomepageCarousel: React.FC<HomepageCarouselProps> = ({
  slides,
  autoplay = false,
  autoplayDelay = 4000,
  className,
}) => {
  const [selectedIndex, setSelectedIndex] = useState(0);

  const [emblaRef, emblaApi] = useEmblaCarousel(
    {
      loop: true,
      align: "center",
      containScroll: "trimSnaps",
    },
    [WheelGesturesPlugin()],
  );

  const scrollTo = useCallback(
    (index: number) => emblaApi && emblaApi.scrollTo(index),
    [emblaApi],
  );

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setSelectedIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    onSelect();
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);
  }, [emblaApi, onSelect]);

  useEffect(() => {
    if (!emblaApi || !autoplay) return;

    const autoplayInterval = setInterval(() => {
      emblaApi.scrollNext();
    }, autoplayDelay);

    return () => clearInterval(autoplayInterval);
  }, [emblaApi, autoplay, autoplayDelay]);

  // Initialize PhotoSwipe lightbox
  useEffect(() => {
    const lightbox = new PhotoSwipeLightbox({
      mainClass: "pswp--custom-icon-colors",
      gallery: ".homepage-carousel-lightbox",
      children: "a",
      pswpModule: () => import("photoswipe"),
    });

    lightbox.init();

    return () => {
      lightbox.destroy();
    };
  }, []);

  if (!slides || slides.length === 0) {
    return null;
  }

  return (
    <div
      className={cn(
        "relative w-full mx-auto homepage-carousel-lightbox",
        className,
      )}
    >
      {/* Carousel Container */}
      <div className="overflow-hidden" ref={emblaRef}>
        <div className="flex w-full transform-[translateX(10%)] md:transform-[translateX(16.666667%)]">
          {slides.map((slide, index) => (
            <div
              key={slide.id}
              className="flex-[0_0_80%] md:flex-[0_0_66.666667%] min-w-0"
            >
              <div
                className={cn(
                  "relative aspect-4/3 md:aspect-auto md:max-h-142.5 md:h-167.5 rounded-lg overflow-hidden transition-all duration-500 ease-out transform-gpu",
                  index === selectedIndex
                    ? "scale-99 opacity-100"
                    : "scale-90 opacity-70",
                )}
                style={{
                  boxShadow:
                    "var(--sds-size-depth-0) var(--sds-size-depth-100) var(--sds-size-depth-100) var(--sds-size-depth-negative-025) var(--sds-color-black-200)",
                }}
              >
                <a
                  href={slide.image}
                  role="button"
                  aria-label={`View full-size image: ${
                    slide.alt || slide.title
                  }`}
                  data-pswp-src={slide.image}
                  data-pswp-width={slide.width || 1200}
                  data-pswp-height={slide.height || 800}
                  className="relative block w-full h-full cursor-zoom-in"
                >
                  <CarouselSlideImage
                    slide={slide}
                    loading={
                      index <= 1 || index === slides.length - 1
                        ? "eager"
                        : "lazy"
                    }
                    fetchPriority={
                      index <= 1 || index === slides.length - 1
                        ? "high"
                        : "auto"
                    }
                  />
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Dots Indicator */}
      <div className="flex justify-center mt-6 md:mt-8 space-x-2">
        {slides.map((_, index) => (
          <button
            key={index}
            className={cn(
              "transition-all duration-300 rounded-full",
              index === selectedIndex
                ? "w-8 h-2 bg-yellow-400"
                : "w-2 h-2 bg-gray-400",
            )}
            onClick={() => scrollTo(index)}
            aria-label={`Go to slide ${index + 1}`}
          />
        ))}
      </div>
    </div>
  );
};
