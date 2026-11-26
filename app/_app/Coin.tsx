/** Small isometric-style credit coin: Brainfish lime fill, dark olive rim, white face. */
export function Coin({ size = 14 }: { size?: number }) {
  return (
    <svg className="coin" width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <ellipse cx="8" cy="9.4" rx="6.2" ry="5" fill="var(--lime-soft, var(--violet-soft))" stroke="var(--violet)" strokeWidth="1.2" />
      <ellipse cx="8" cy="7.4" rx="6.2" ry="5" fill="#fff" stroke="var(--violet)" strokeWidth="1.2" />
      <ellipse cx="8" cy="7.4" rx="3.4" ry="2.6" stroke="var(--violet)" strokeWidth="1" opacity=".55" />
    </svg>
  );
}
