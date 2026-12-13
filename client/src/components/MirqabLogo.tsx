import React from "react";

export function MirqabLogo({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="36"
        height="36"
        rx="10"
        fill="#041E2E"
        stroke="#20C5C7"
        strokeOpacity="0.45"
        strokeWidth="1.5"
      />
      {/* Simplified geometric rook silhouette */}
      <path
        d="M12 10H15.5V13H18.25V10H21.75V13H24.5V10H28V16.5L25.5 19V27.5L28 30.5H12L14.5 27.5V19L12 16.5V10Z"
        fill="#E6F2F8"
        fillOpacity="0.92"
      />
      {/* Turquoise observation beam */}
      <path
        d="M7 24.5L33 13.5"
        stroke="#20C5C7"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="31.5" cy="14.2" r="2.2" fill="#20C5C7" />
    </svg>
  );
}
