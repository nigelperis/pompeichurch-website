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
  fullImage: string;
  srcSet: string;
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
  return (
    <img
      src={slide.image}
      srcSet={slide.srcSet || undefined}
      sizes="(min-width: 1536px) 66.67vw, (min-width: 768px) 50vw, 80vw"
      alt={slide.alt || slide.title}
      className="h-full w-full object-cover"
      width={slide.width || 1200}
      height={slide.height || 800}
      loading={loading}
      fetchPriority={fetchPriority}
    />
  );
}

export const HomepageCarousel: React.FC<HomepageCarouselProps> = ({
  slides,
  autoplay = false,
  autoplayDelay = 4000,
  className,
}) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const slideCount = slides.length;

  const [emblaRef, emblaApi] = useEmblaCarousel(
    {
      loop: slideCount > 1,
      align: "center",
      containScroll: slideCount === 2 ? false : "trimSnaps",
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
      <div className="overflow-hidden pb-3" ref={emblaRef}>
        <div
          className={cn(
            "flex w-full",
            slideCount === 1
              ? "justify-center"
              : "transform-[translateX(10%)] md:transform-[translateX(25%)] 2xl:transform-[translateX(16.666667%)]",
          )}
        >
          {slides.map((slide, index) => (
            <div
              key={slide.id}
              className={cn(
                "flex-[0_0_80%] md:flex-[0_0_50%] 2xl:flex-[0_0_66.666667%] min-w-0",
                !emblaApi &&
                  slideCount >= 2 &&
                  index === slideCount - 1 &&
                  "transform-[translateX(var(--initial-loop-offset))]",
              )}
              style={
                {
                  "--initial-loop-offset": `-${slideCount * 100}%`,
                } as React.CSSProperties
              }
            >
              <div
                className={cn(
                  "relative aspect-4/3 2xl:aspect-auto 2xl:max-h-142.5 2xl:h-167.5 rounded-lg overflow-hidden transition-all duration-500 ease-out transform-gpu",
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
                  href={slide.fullImage}
                  role="button"
                  aria-label={`View full-size image: ${
                    slide.alt || slide.title
                  }`}
                  data-pswp-src={slide.fullImage}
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
                    fetchPriority={index === 0 ? "high" : "auto"}
                  />
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Dots Indicator */}
      <div className="flex justify-center mt-4 md:mt-8 space-x-2">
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
