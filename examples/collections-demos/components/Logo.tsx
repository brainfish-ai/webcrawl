interface MarkProps {
  size?: number;
  className?: string;
}

/** The "Lift" mark from webcrawl.app/brand, drawn with the same hairline classes. */
export function Mark({ size = 24, className = '' }: MarkProps) {
  return (
    <svg
      viewBox="-34.6 -26.24 69.19 67.49"
      width={size}
      height={size}
      className={`wc-mark ${className}`}
      aria-hidden="true"
    >
      <g>
        <path
          d="M-31.6 16L-31.04 14.38L-29.44 13L-5.2 -1L-2.81 -1.92L0 -2.24L2.81 -1.92L5.2 -1L29.44 13L31.04 14.38L31.6 16L31.6 20L31.04 21.62L29.44 23L5.2 37L2.81 37.92L0 38.24L-2.81 37.92L-5.2 37L-29.44 23L-31.04 21.62L-31.6 20Z"
          className="mk-sil"
        />
        <path
          d="M31.6 16L31.04 17.62L29.44 19L5.2 33L2.81 33.92L0 34.24L-2.81 33.92L-5.2 33L-29.44 19L-31.04 17.62L-31.6 16"
          className="mk-crease"
        />
      </g>
      <g>
        <path
          d="M-31.6 8L-31.04 6.38L-29.44 5L-5.2 -9L-2.81 -9.92L0 -10.24L2.81 -9.92L5.2 -9L29.44 5L31.04 6.38L31.6 8L31.6 12L31.04 13.62L29.44 15L5.2 29L2.81 29.92L0 30.24L-2.81 29.92L-5.2 29L-29.44 15L-31.04 13.62L-31.6 12Z"
          className="mk-sil"
        />
        <path
          d="M31.6 8L31.04 9.62L29.44 11L5.2 25L2.81 25.92L0 26.24L-2.81 25.92L-5.2 25L-29.44 11L-31.04 9.62L-31.6 8"
          className="mk-crease"
        />
      </g>
      <path d="M0 28L0 19M-34.64 8L-34.64 -1M34.64 8L34.64 -1" className="mk-l mk-dim mk-dash" />
      <g className="hi">
        <path
          d="M-31.6 -5L-31.04 -6.62L-29.44 -8L-5.2 -22L-2.81 -22.92L0 -23.24L2.81 -22.92L5.2 -22L29.44 -8L31.04 -6.62L31.6 -5L31.6 -1L31.04 0.62L29.44 2L5.2 16L2.81 16.92L0 17.24L-2.81 16.92L-5.2 16L-29.44 2L-31.04 0.62L-31.6 -1Z"
          className="mk-sil"
        />
        <path
          d="M31.6 -5L31.04 -3.38L29.44 -2L5.2 12L2.81 12.92L0 13.24L-2.81 12.92L-5.2 12L-29.44 -2L-31.04 -3.38L-31.6 -5"
          className="mk-crease"
        />
      </g>
      <path d="M-2.6 -15.5L17.32 -4M-9.53 -11.5L4.33 -3.5M-16.45 -7.5L0.87 2.5" className="mk-l mk-hi" />
    </svg>
  );
}

export function Wordmark({ size = 24, className = '' }: MarkProps) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <Mark size={size} />
      <span className="text-[15px] font-semibold tracking-[-0.02em]">Webcrawl</span>
    </span>
  );
}
