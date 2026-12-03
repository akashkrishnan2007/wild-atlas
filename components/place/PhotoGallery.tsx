'use client';

import { useState } from 'react';

interface PhotoGalleryProps {
  photos: string[];
  language: 'en' | 'ta';
  onClose: () => void;
}

export function PhotoGallery({ photos, language, onClose }: PhotoGalleryProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(false);

  const prevImage = () => {
    setCurrentIndex((i) => (i === 0 ? photos.length - 1 : i - 1));
  };

  const nextImage = () => {
    setCurrentIndex((i) => (i === photos.length - 1 ? 0 : i + 1));
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <button
        className="absolute top-4 left-4 size-[44px] rounded-full bg-white/90 backdrop-blur-sm border border-white/20 flex items-center justify-center text-[#181917] hover:bg-[#f2efe9] cursor-pointer"
        onClick={prevImage}
        aria-label="Previous photo"
      >
        <img src="/assets/figma/v2/s2-imgContainer1.svg" alt="" width={14} height={14} />
      </button>

      <button
        className="absolute top-4 right-4 size-[44px] rounded-full bg-white/90 backdrop-blur-sm border border-white/20 flex items-center justify-center text-[#181917] hover:bg-[#f2efe9] cursor-pointer"
        onClick={nextImage}
        aria-label="Next photo"
      >
        <img src="/assets/figma/v2/s2-imgContainer2.svg" alt="" width={14} height={14} />
      </button>

      {photos.length > 0 ? (
        isLoading ? (
          <div className="relative w-full max-w-[90%] max-h-[80%]">
            <div className="absolute inset-0 flex items-center justify-center">
              <svg
                className="size-[64px] text-[#7d8179] animate-spin"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
              >
                <circle
                  cx="12"
                  cy="12"
                  r="10"
                  strokeOpacity="0.25"
                />
                <path
                  d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                  strokeOpacity="0.5"
                />
              </svg>
            </div>
          </div>
        ) : (
          <div className="relative w-full max-w-[90%] max-h-[80%]">
            <img
              src={photos[currentIndex]}
              alt=""
              className="w-full h-full object-cover rounded-lg"
              onLoad={() => setIsLoading(false)}
            />
            <div
              className="absolute bottom-3 left-3 right-3 bg-black/70 text-center text-[12px] text-[#faf8f4] py-2 rounded-[8px]"
            >
              Photo {currentIndex + 1} of {photos.length}
            </div>
          </div>
        )
      ) : (
        <p className="text-[14px] text-[#faf8f4]">No photos available</p>
      )}
    </div>
  );
}