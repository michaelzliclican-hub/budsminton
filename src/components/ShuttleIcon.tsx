interface ShuttleIconProps {
  size?: number;
  className?: string;
}

export function ShuttleIcon({ size = 18, className }: ShuttleIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <g transform="rotate(-35 12 12)">
        <path
          d="M8.5 16.5C8.5 19.2 15.5 19.2 15.5 16.5L14.8 14H9.2L8.5 16.5Z"
          fill="currentColor"
        />
        <path
          d="M9.2 14L5.5 5.2L9.3 6.5L10.7 14H9.2Z"
          fill="currentColor"
          opacity="0.9"
        />
        <path d="M10.7 14L10.3 4H13.7L13.3 14H10.7Z" fill="currentColor" />
        <path
          d="M13.3 14L14.7 6.5L18.5 5.2L14.8 14H13.3Z"
          fill="currentColor"
          opacity="0.9"
        />
        <line
          x1="7.8"
          y1="11.2"
          x2="16.2"
          y2="11.2"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
