"use client";

export default function CGPointsIcon({
  className = "w-4 h-4",
}: {
  className?: string;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="cgDiamondGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#13C995" />
          <stop offset="100%" stopColor="#0B7650" />
        </linearGradient>
      </defs>
      <path
        d="M12 2.5L21 12L12 21.5L3 12L12 2.5Z"
        fill="url(#cgDiamondGrad)"
      />
      <path
        d="M12 6.2L17.3 12L12 17.8L6.7 12L12 6.2Z"
        fill="white"
        fillOpacity="0.22"
      />
    </svg>
  );
}
