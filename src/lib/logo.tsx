/**
 * The Jogo logo as plain SVG, so pages and generated images draw the same thing.
 * No hooks or CSS here: `next/og` renders these too.
 */

/** A J in a 100×140 playing card. */
const CARD_J =
  "M36 38H70V84C70 102 60 110 47 110C35 110 27 103 25 91L41 86C42 92 44 95 48 95C52 95 54 91 54 84V53H36Z";

/** "ogo" outlined from Outfit ExtraBold: 100 units to the em, baseline at y=0. */
const OGO =
  "M29.2 1.1Q21.3 1.1 15.2 -2.2Q9 -5.6 5.4 -11.5Q1.8 -17.3 1.8 -24.6Q1.8 -31.9 5.4 -37.7Q8.9 -43.4 15.1 -46.8Q21.3 -50.1 29.1 -50.1Q36.9 -50.1 43 -46.8Q49.2 -43.4 52.8 -37.7Q56.4 -31.9 56.4 -24.6Q56.4 -17.3 52.9 -11.5Q49.3 -5.6 43.2 -2.2Q37 1.1 29.2 1.1ZM29.1 -14.4Q32 -14.4 34.2 -15.7Q36.3 -16.9 37.5 -19.2Q38.7 -21.5 38.7 -24.5Q38.7 -27.5 37.5 -29.8Q36.2 -32 34.1 -33.2Q32 -34.5 29.1 -34.5Q26.3 -34.5 24.1 -33.2Q21.9 -31.9 20.7 -29.7Q19.5 -27.4 19.5 -24.4Q19.5 -21.5 20.7 -19.2Q21.9 -16.9 24.1 -15.7Q26.3 -14.4 29.1 -14.4ZM82.1 22.2Q74 22.2 67.8 19.5Q61.5 16.7 58 11.7L68.5 1.3Q71 4 74 5.6Q77 7.1 81.3 7.1Q86.5 7.1 89.5 4.6Q92.6 2 92.6 -2.8V-15.5L95.4 -26.1L92.9 -36.6V-48.9H110V-3.4Q110 4.4 106.3 10.2Q102.7 15.9 96.4 19.1Q90.1 22.2 82.1 22.2ZM81.3 -1.8Q74.5 -1.8 69.2 -5Q64 -8.1 61 -13.6Q58 -19.1 58 -25.9Q58 -32.7 61 -38.1Q64 -43.5 69.2 -46.7Q74.5 -49.9 81.3 -49.9Q85.9 -49.9 89.8 -48.2Q93.6 -46.6 96 -43.7Q98.4 -40.7 99 -36.8V-14.9Q98.4 -11 96 -8.1Q93.5 -5.1 89.7 -3.5Q85.9 -1.8 81.3 -1.8ZM84.5 -16.9Q87.3 -16.9 89.4 -18.2Q91.4 -19.4 92.5 -21.5Q93.6 -23.5 93.6 -25.9Q93.6 -28.4 92.5 -30.4Q91.4 -32.4 89.4 -33.6Q87.4 -34.9 84.6 -34.9Q81.9 -34.9 79.9 -33.6Q77.8 -32.4 76.7 -30.4Q75.6 -28.3 75.6 -25.9Q75.6 -23.6 76.7 -21.6Q77.8 -19.5 79.8 -18.2Q81.8 -16.9 84.5 -16.9ZM142.2 1.1Q134.3 1.1 128.2 -2.2Q122 -5.6 118.4 -11.5Q114.8 -17.3 114.8 -24.6Q114.8 -31.9 118.3 -37.7Q121.9 -43.4 128.1 -46.8Q134.3 -50.1 142.1 -50.1Q149.9 -50.1 156.1 -46.8Q162.2 -43.4 165.8 -37.7Q169.4 -31.9 169.4 -24.6Q169.4 -17.3 165.9 -11.5Q162.3 -5.6 156.2 -2.2Q150 1.1 142.2 1.1ZM142.1 -14.4Q145 -14.4 147.2 -15.7Q149.3 -16.9 150.5 -19.2Q151.7 -21.5 151.7 -24.5Q151.7 -27.5 150.4 -29.8Q149.2 -32 147.1 -33.2Q145 -34.5 142.1 -34.5Q139.3 -34.5 137.1 -33.2Q134.9 -31.9 133.7 -29.7Q132.5 -27.4 132.5 -24.4Q132.5 -21.5 133.7 -19.2Q134.9 -16.9 137.1 -15.7Q139.3 -14.4 142.1 -14.4Z";

export function Wordmark({
  card,
  j,
  letters,
  height,
  className,
}: {
  card: string;
  j: string;
  letters: string;
  /** Pixel height, for generated images. Pages size it with CSS instead. */
  height?: number;
  className?: string;
}) {
  return (
    <svg
      role="img"
      aria-label="Jogo"
      className={className}
      width={height && (height * 247) / 117}
      height={height}
      viewBox="-6 -94 247 117"
      style={{ overflow: "visible" }}
    >
      <g transform="rotate(-7 32.45 -43.95) translate(0 -89.4) scale(0.649)">
        <rect width="100" height="140" rx="17" fill={card} />
        <path d={CARD_J} fill={j} />
      </g>
      <path d={OGO} transform="translate(70.1 0)" fill={letters} />
    </svg>
  );
}

/** The card on its own, centred in a square: the app icon. */
export function CardIcon({
  size,
  card,
  j,
  glow,
}: {
  size: number;
  card: string;
  j: string;
  glow: boolean;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 200 200">
      <defs>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
      </defs>
      <g transform="rotate(-7 100 100)">
        {glow ? (
          <rect x="48" y="27.2" width="104" height="145.6" rx="17.7" fill={card} opacity="0.6" filter="url(#glow)" />
        ) : null}
        <g transform="translate(48 27.2) scale(1.04)">
          <rect width="100" height="140" rx="17" fill={card} />
          <path d={CARD_J} fill={j} />
        </g>
      </g>
    </svg>
  );
}
