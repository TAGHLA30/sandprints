/**
 * Sandprints art kit. Every picture in the game is an original SVG drawn here.
 * Style: warm flat illustration. Board tiles are drawn in a 100×100 box.
 */
import { memo } from 'react';
import { hashString, mulberry32 } from '../shared/puzzle';

type IconProps = { size?: number; className?: string };

const svgProps = (size: number | undefined, className: string | undefined) => ({
  width: size ?? 24,
  height: size ?? 24,
  className,
  'aria-hidden': true,
});

// ---------- icons ----------

export const WaterSkinIcon = ({ size, className }: IconProps) => (
  <svg viewBox="0 0 64 64" {...svgProps(size, className)}>
    <path
      d="M26,14 C8,14 4,32 10,46"
      fill="none"
      stroke="#5a2d12"
      strokeWidth="3"
      strokeLinecap="round"
    />
    <path
      d="M22,20 C13,28 9,41 15,53 C21,62 43,62 49,53 C55,41 51,28 42,20 Z"
      fill="#b56a33"
      stroke="#6b3a1c"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
    <path
      d="M20,30 C16,38 16,46 20,52 C17,44 18,36 24,28 Z"
      fill="#d9944f"
      opacity="0.8"
    />
    <rect
      x="25"
      y="8"
      width="14"
      height="14"
      rx="4"
      fill="#8a4f26"
      stroke="#6b3a1c"
      strokeWidth="2"
    />
    <rect
      x="27"
      y="2"
      width="10"
      height="8"
      rx="3"
      fill="#e6c27a"
      stroke="#6b3a1c"
      strokeWidth="2"
    />
    <path
      d="M32,32 C27,39 25,43 25,46 a7,7 0 0 0 14,0 C39,43 37,39 32,32 Z"
      fill="#6ccdf2"
      stroke="#2a7fa8"
      strokeWidth="1.5"
    />
    <ellipse cx="29.5" cy="46" rx="1.6" ry="2.6" fill="#fff" opacity="0.75" />
  </svg>
);

/** Two hoof prints, for the step counter. */
export const HoofprintsIcon = ({ size, className }: IconProps) => (
  <svg viewBox="0 0 48 48" {...svgProps(size, className)}>
    {[
      [15, 14],
      [32, 32],
    ].map(([x, y]) => (
      <g key={`${x}-${y}`} transform={`translate(${x},${y})`}>
        <path
          d="M-7,-10 C-11,-3 -10,6 -4,11 C-1,13 1,13 4,11 C10,6 11,-3 7,-10 C5,-8 2,-7 0,-7 C-2,-7 -5,-8 -7,-10 Z"
          fill="currentColor"
        />
        <path
          d="M0,-7 L0,9"
          stroke="#0f1a3a"
          strokeOpacity="0.45"
          strokeWidth="1.8"
        />
      </g>
    ))}
  </svg>
);

export const DropIcon = ({ size, className }: IconProps) => (
  <svg viewBox="0 0 32 32" {...svgProps(size, className)}>
    <path
      d="M16,3 C11,11 7,16 7,21 a9,9 0 0 0 18,0 C25,16 21,11 16,3 Z"
      fill="#6ccdf2"
      stroke="#2a7fa8"
      strokeWidth="2"
    />
    <ellipse cx="12.5" cy="21" rx="2" ry="3.4" fill="#fff" opacity="0.7" />
  </svg>
);

export const BoneIcon = ({ size, className }: IconProps) => (
  <svg viewBox="0 0 48 48" {...svgProps(size, className)}>
    <g fill="#f4ead2" stroke="#8d7a58" strokeWidth="2" strokeLinejoin="round">
      <path
        d="M12,34 L34,12"
        strokeWidth="9"
        strokeLinecap="round"
        stroke="#8d7a58"
      />
      <path
        d="M12,34 L34,12"
        strokeWidth="5.5"
        strokeLinecap="round"
        stroke="#f4ead2"
      />
      <circle cx="10" cy="30" r="5" />
      <circle cx="14" cy="38" r="5" />
      <circle cx="34" cy="10" r="5" />
      <circle cx="38" cy="18" r="5" />
    </g>
  </svg>
);

export const SkullIcon = ({ size, className }: IconProps) => (
  <svg viewBox="0 0 48 48" {...svgProps(size, className)}>
    <path
      d="M24,5 C13,5 7,13 7,22 C7,28 10,31 14,33 L14,40 L34,40 L34,33 C38,31 41,28 41,22 C41,13 35,5 24,5 Z"
      fill="#f4ead2"
      stroke="#8d7a58"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
    <ellipse cx="17" cy="23" rx="4.5" ry="5.5" fill="#3b2418" />
    <ellipse cx="31" cy="23" rx="4.5" ry="5.5" fill="#3b2418" />
    <path d="M24,28 L21.5,33 L26.5,33 Z" fill="#3b2418" />
    <path
      d="M20,40 L20,35 M24,40 L24,35 M28,40 L28,35"
      stroke="#8d7a58"
      strokeWidth="2"
    />
  </svg>
);

/** Small flag-like oasis icon for hints and the intro card. */
export const OasisIcon = ({ size, className }: IconProps) => (
  <svg viewBox="0 0 48 48" {...svgProps(size, className)}>
    <ellipse
      cx="24"
      cy="36"
      rx="19"
      ry="8"
      fill="#2f9aa0"
      stroke="#e8d49a"
      strokeWidth="2.5"
    />
    <path
      d="M13,36 q5,-3 10,0"
      stroke="#bfeee9"
      strokeWidth="1.6"
      fill="none"
      strokeLinecap="round"
    />
    <path
      d="M24,34 C24,26 22,18 20,12"
      stroke="#6a3b22"
      strokeWidth="3"
      fill="none"
      strokeLinecap="round"
    />
    {[-60, -20, 20, 60, 100, -100].map((r) => (
      <path
        key={r}
        transform={`translate(20,12) rotate(${r})`}
        d="M0,0 C5,-3 9,-1 13,4 C8,2 4,1 0,0 Z"
        fill="#3f8f48"
      />
    ))}
    <path
      d="M34,34 C34,28 36,24 38,20"
      stroke="#6a3b22"
      strokeWidth="2.4"
      fill="none"
      strokeLinecap="round"
    />
    {[-50, 0, 50, 100, -100].map((r) => (
      <path
        key={r}
        transform={`translate(38,20) rotate(${r})`}
        d="M0,0 C4,-2 7,-1 10,3 C6,1 3,1 0,0 Z"
        fill="#2f6b3a"
      />
    ))}
  </svg>
);

/** Pointing hand (original drawing). The fingertip is at (0,0). */
export const HandIcon = ({ size, className }: IconProps) => (
  <svg viewBox="-34 -6 78 104" {...svgProps(size, className)}>
    <ellipse cx="6" cy="92" rx="22" ry="5" fill="#000" opacity="0.18" />
    <g stroke="#8a6a46" strokeWidth="2.2" strokeLinejoin="round" fill="#fffaf0">
      <path d="M-24,56 C-34,52 -34,40 -24,40 C-18,40 -14,44 -10,48 Z" />
      <path d="M-8,10 a8,9 0 0 1 16,0 L8,44 L-8,44 Z" />
      <path d="M-10,42 C-24,44 -26,60 -22,74 C-20,84 -8,90 6,90 C22,90 30,80 30,66 C30,52 24,40 8,40 Z" />
    </g>
    <path
      d="M-14,58 C-10,70 -2,76 8,76"
      stroke="#d8c7a4"
      strokeWidth="2.4"
      fill="none"
      strokeLinecap="round"
    />
    <path
      d="M14,44 L14,60 M22,48 L22,62"
      stroke="#d8c7a4"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <path
      d="M-4,12 L-4,30"
      stroke="#fff"
      strokeWidth="2.4"
      strokeLinecap="round"
      opacity="0.9"
    />
  </svg>
);

// ---------- board tiles (100×100 box) ----------

/** Shared gradients and clips. Mount once inside the board's <svg>. */
export const ArtDefs = () => (
  <defs>
    <linearGradient id="tileLight" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#fff7e0" stopOpacity="0.6" />
      <stop offset="0.55" stopColor="#fff7e0" stopOpacity="0" />
      <stop offset="1" stopColor="#b8672c" stopOpacity="0.22" />
    </linearGradient>
    <clipPath id="tileClip">
      <rect x="3" y="3" width="94" height="94" rx="14" />
    </clipPath>
    <linearGradient id="fogSky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#070d26" />
      <stop offset="0.6" stopColor="#13235a" />
      <stop offset="1" stopColor="#3b2a5a" />
    </linearGradient>
    <radialGradient id="pondGrad" cx="0.4" cy="0.35" r="0.8">
      <stop offset="0" stopColor="#52c1bd" />
      <stop offset="0.6" stopColor="#2b9aa3" />
      <stop offset="1" stopColor="#17697a" />
    </radialGradient>
    <radialGradient id="starGlow">
      <stop offset="0" stopColor="#ffe9a8" stopOpacity="0.9" />
      <stop offset="1" stopColor="#ffe9a8" stopOpacity="0" />
    </radialGradient>
  </defs>
);

const SAND_TONES = ['#f0cf93', '#ecc88a', '#f3d59e', '#e9c286'];

export const SandArt = ({ seed }: { seed: number }) => {
  const r = mulberry32(seed);
  const tone = SAND_TONES[Math.floor(r() * SAND_TONES.length)] ?? '#f0cf93';
  const ripple = 30 + r() * 38;
  const specks = Array.from({ length: 8 }, () => ({
    x: 10 + r() * 80,
    y: 10 + r() * 80,
    s: 0.8 + r() * 1.4,
    dark: r() > 0.5,
  }));
  return (
    <g>
      <rect x="3" y="3" width="94" height="94" rx="14" fill={tone} />
      <rect x="3" y="3" width="94" height="94" rx="14" fill="url(#tileLight)" />
      <path
        d={`M12,${ripple} q19,-9 38,0 t38,0`}
        stroke="#fff6da"
        strokeOpacity="0.6"
        strokeWidth="2.4"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d={`M16,${ripple + 17} q17,-7 34,0 t30,0`}
        stroke="#b98650"
        strokeOpacity="0.32"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
      {specks.map((s, i) => (
        <circle
          key={i}
          cx={s.x}
          cy={s.y}
          r={s.s}
          fill={s.dark ? '#b98650' : '#fff6dc'}
          opacity="0.5"
        />
      ))}
    </g>
  );
};

export const DuneArt = ({ seed }: { seed: number }) => {
  const flip = mulberry32(seed)() > 0.5;
  return (
    <g clipPath="url(#tileClip)">
      <g transform={flip ? 'translate(100,0) scale(-1,1)' : undefined}>
        <rect x="0" y="0" width="100" height="100" fill="#e39a55" />
        <path
          d="M0,72 C25,42 55,46 100,16 L100,36 C60,62 30,68 0,94 Z"
          fill="#f6bd78"
        />
        <path d="M0,94 C30,68 60,62 100,36 L100,100 L0,100 Z" fill="#b35d2d" />
        <path
          d="M0,72 C25,42 55,46 100,16"
          stroke="#ffe0a8"
          strokeWidth="2.4"
          fill="none"
        />
        <path
          d="M14,92 C38,76 62,72 90,56"
          stroke="#8d4423"
          strokeOpacity="0.45"
          strokeWidth="2"
          fill="none"
        />
        <path
          d="M30,98 C52,86 74,82 98,70"
          stroke="#8d4423"
          strokeOpacity="0.35"
          strokeWidth="2"
          fill="none"
        />
        <path
          d="M8,62 C20,52 34,50 48,46"
          stroke="#fff0c8"
          strokeOpacity="0.55"
          strokeWidth="2"
          fill="none"
        />
      </g>
    </g>
  );
};

export const WellArt = ({ dry }: { dry: boolean }) => (
  <g>
    <circle cx="50" cy="52" r="33" fill="#8d4a22" opacity="0.18" />
    <circle
      cx="50"
      cy="50"
      r="32"
      fill="#c78d55"
      stroke="#7a4a2a"
      strokeWidth="2.5"
    />
    {Array.from({ length: 10 }, (_, i) => (
      <rect
        key={i}
        x="-6"
        y="-33"
        width="12"
        height="9"
        rx="2.5"
        fill={i % 2 ? '#d9a468' : '#b87b45'}
        stroke="#7a4a2a"
        strokeWidth="1.2"
        transform={`translate(50,50) rotate(${i * 36})`}
      />
    ))}
    {dry ? (
      <g>
        <circle cx="50" cy="50" r="21" fill="#7a5a3a" />
        <circle cx="50" cy="50" r="21" fill="#4a3220" opacity="0.5" />
        <path
          d="M36,44 L46,52 L40,60 M50,36 L52,50 L64,56 M60,40 L56,48"
          stroke="#2d1d12"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />
      </g>
    ) : (
      <g>
        <circle cx="50" cy="50" r="21" fill="url(#pondGrad)" />
        <path
          d="M38,46 q6,-6 14,-2"
          stroke="#d3f6f2"
          strokeWidth="2.2"
          fill="none"
          strokeLinecap="round"
        />
        <ellipse cx="44" cy="43" rx="3.5" ry="2" fill="#fff" opacity="0.6" />
      </g>
    )}
  </g>
);

const palmLeaves = (cx: number, cy: number, s: number, key: string) => (
  <g key={key} transform={`translate(${cx},${cy}) scale(${s})`}>
    {Array.from({ length: 8 }, (_, i) => (
      <path
        key={i}
        transform={`rotate(${i * 45 + (i % 2) * 8})`}
        d="M0,0 C7,-6 8,-20 0,-31 C-8,-20 -7,-6 0,0 Z"
        fill={i % 2 ? '#2f6b3a' : '#468a46'}
        stroke="#1f4a28"
        strokeWidth="1"
      />
    ))}
    <circle r="4" fill="#6a3b22" />
    <circle cx="2" cy="-1" r="1.3" fill="#e8b765" />
  </g>
);

/** The oasis: a pond ringed by reeds and palms. It spills a little past its tile. */
export const OasisArt = ({ shine }: { shine: boolean }) => (
  <g>
    <ellipse cx="50" cy="56" rx="62" ry="54" fill="#6a9a4a" opacity="0.28" />
    <ellipse cx="50" cy="56" rx="44" ry="34" fill="#e8d49a" />
    <ellipse
      cx="50"
      cy="56"
      rx="39"
      ry="29"
      fill="url(#pondGrad)"
      stroke="#bfe6df"
      strokeWidth="2"
    />
    <path
      d="M24,52 q12,-8 26,-2 t24,-2"
      stroke="#d3f6f2"
      strokeWidth="2.4"
      fill="none"
      strokeLinecap="round"
      opacity="0.8"
    />
    <path
      d="M32,64 q10,-5 20,0 t18,-2"
      stroke="#d3f6f2"
      strokeWidth="2"
      fill="none"
      strokeLinecap="round"
      opacity="0.6"
    />
    {[
      [10, 42],
      [90, 40],
      [18, 82],
      [84, 84],
      [50, 20],
    ].map(([x, y]) => (
      <ellipse
        key={`${x}${y}`}
        cx={x}
        cy={y}
        rx="12"
        ry="8"
        fill="#3f7a3c"
        opacity="0.9"
      />
    ))}
    {palmLeaves(14, 30, 0.7, 'p1')}
    {palmLeaves(88, 26, 0.62, 'p2')}
    {palmLeaves(16, 84, 0.55, 'p3')}
    {palmLeaves(86, 82, 0.66, 'p4')}
    {shine && (
      <g className="twinkle">
        <circle cx="38" cy="50" r="10" fill="url(#starGlow)" />
        <circle cx="64" cy="62" r="8" fill="url(#starGlow)" />
      </g>
    )}
  </g>
);

export const HoofMarks = ({ seed }: { seed: number }) => {
  const r = mulberry32(seed);
  const a = r() * 20;
  return (
    <g fill="#7a3f1a" opacity="0.22">
      <ellipse cx="38" cy="62" rx="5" ry="7" transform={`rotate(${a} 38 62)`} />
      <ellipse
        cx="62"
        cy="40"
        rx="5"
        ry="7"
        transform={`rotate(${-a} 62 40)`}
      />
    </g>
  );
};

// ---------- fog: a night sky with golden stars ----------

export const NightFog = memo(
  ({ width, height }: { width: number; height: number }) => {
    const r = mulberry32(hashString('fog-stars'));
    const stars = Array.from(
      { length: Math.round((width * height) / 4200) },
      (_, i) => ({
        x: r() * width,
        y: r() * height,
        s: 0.8 + r() * r() * 3.6,
        big: i % 11 === 0,
        twinkle: i % 7 === 0,
        d: r() * 4,
      })
    );
    return (
      <g>
        <rect width={width} height={height} rx="26" fill="url(#fogSky)" />
        <g stroke="#f7d27a" strokeOpacity="0.16" strokeWidth="1.6">
          {Array.from({ length: Math.round(width / 100) - 1 }, (_, i) => (
            <line
              key={`v${i}`}
              x1={(i + 1) * 100}
              y1="0"
              x2={(i + 1) * 100}
              y2={height}
            />
          ))}
          {Array.from({ length: Math.round(height / 100) - 1 }, (_, i) => (
            <line
              key={`h${i}`}
              x1="0"
              y1={(i + 1) * 100}
              x2={width}
              y2={(i + 1) * 100}
            />
          ))}
        </g>
        {stars.map((s, i) => (
          <g
            key={i}
            className={s.twinkle ? 'twinkle' : undefined}
            style={{ animationDelay: `${s.d}s` }}
          >
            {s.big && (
              <circle cx={s.x} cy={s.y} r={s.s * 4.2} fill="url(#starGlow)" />
            )}
            <circle cx={s.x} cy={s.y} r={s.s} fill="#f7d27a" />
          </g>
        ))}
      </g>
    );
  }
);
NightFog.displayName = 'NightFog';

// ---------- the caravan on the board (top-down, facing up, origin at the centre) ----------

const BLANKETS = ['#e0662b', '#2f8f9d', '#c0392b'];

export const CamelTop = ({ variant }: { variant: number }) => {
  const blanket = BLANKETS[variant % BLANKETS.length] ?? '#e0662b';
  return (
    <g>
      <ellipse cx="3" cy="6" rx="22" ry="38" fill="#3a1d0e" opacity="0.22" />
      <g fill="#4a2a18">
        <ellipse className="leg leg-a" cx="-14" cy="-12" rx="4.5" ry="8" />
        <ellipse className="leg leg-b" cx="14" cy="-12" rx="4.5" ry="8" />
        <ellipse className="leg leg-b" cx="-14" cy="18" rx="4.5" ry="8" />
        <ellipse className="leg leg-a" cx="14" cy="18" rx="4.5" ry="8" />
      </g>
      <path
        d="M0,34 C3,38 4,42 2,46"
        stroke="#4a2a18"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <ellipse cx="0" cy="2" rx="17" ry="31" fill="#7b4a2b" />
      <ellipse cx="5" cy="2" rx="10" ry="27" fill="#8f5a35" />
      <path d="M-4,-24 L-4.5,-44 L4.5,-44 L4,-24 Z" fill="#7b4a2b" />
      <ellipse cx="0" cy="-51" rx="7" ry="9.5" fill="#8a5430" />
      <ellipse cx="0" cy="-58" rx="5" ry="4.5" fill="#b27a4a" />
      <ellipse cx="-6.5" cy="-47" rx="2.2" ry="3.6" fill="#6a3b22" />
      <ellipse cx="6.5" cy="-47" rx="2.2" ry="3.6" fill="#6a3b22" />
      <ellipse cx="0" cy="1" rx="11" ry="13" fill="#a46a3c" />
      <rect
        x="-14"
        y="-12"
        width="28"
        height="26"
        rx="7"
        fill={blanket}
        stroke="#3a1d0e"
        strokeOpacity="0.4"
        strokeWidth="1.2"
      />
      <path
        d="M-14,-5 L14,-5 M-14,2 L14,2 M-14,9 L14,9"
        stroke="#f6dca0"
        strokeWidth="1.8"
        opacity="0.85"
      />
      <circle
        cx="0"
        cy="1"
        r="4.2"
        fill="#a46a3c"
        stroke="#6a3b22"
        strokeWidth="1"
      />
    </g>
  );
};

export const GuideTop = () => (
  <g>
    <ellipse cx="2" cy="4" rx="17" ry="14" fill="#3a1d0e" opacity="0.22" />
    <ellipse
      className="leg leg-a"
      cx="-5"
      cy="11"
      rx="3.4"
      ry="5.5"
      fill="#6a3b22"
    />
    <ellipse
      className="leg leg-b"
      cx="5"
      cy="11"
      rx="3.4"
      ry="5.5"
      fill="#6a3b22"
    />
    <path
      d="M15,-4 L15,-30"
      stroke="#6a3b22"
      strokeWidth="3"
      strokeLinecap="round"
    />
    <ellipse cx="0" cy="2" rx="14.5" ry="9" fill="#2f5d9e" />
    <ellipse cx="-3" cy="0" rx="9" ry="5.5" fill="#4a7cc4" opacity="0.8" />
    <ellipse cx="12" cy="-2" rx="3.4" ry="4" fill="#e0b080" />
    <circle
      cx="0"
      cy="-1"
      r="8"
      fill="#f1e3c2"
      stroke="#b99a64"
      strokeWidth="1.2"
    />
    <path
      d="M-6,-2 C-2,-8 4,-8 6,-2 M-5,2 C-1,-3 3,-3 5,2"
      stroke="#c9ab70"
      strokeWidth="1.4"
      fill="none"
    />
    <path
      d="M0,8 C-3,14 -8,16 -12,15"
      stroke="#f1e3c2"
      strokeWidth="3"
      fill="none"
      strokeLinecap="round"
    />
  </g>
);

// ---------- side view silhouettes (splash screen) ----------

/** Walking camel, facing right. Feet at y≈42, origin near the body centre. */
export const CamelSide = ({
  rider,
  tone,
  blanket,
}: {
  rider?: boolean;
  tone: string;
  blanket: string;
}) => (
  <g fill={tone} stroke={tone}>
    <g
      className="side-leg leg-b"
      strokeWidth="5"
      strokeLinecap="round"
      fill="none"
      opacity="0.8"
    >
      <path d="M-22,10 L-24,28 L-22,42" />
      <path d="M20,10 L22,28 L21,42" />
    </g>
    <path
      d="M-36,-6 C-42,-2 -42,6 -39,12"
      strokeWidth="3"
      fill="none"
      strokeLinecap="round"
    />
    <ellipse cx="-2" cy="2" rx="38" ry="15" strokeWidth="0" />
    <ellipse cx="-4" cy="-14" rx="12" ry="10" strokeWidth="0" />
    <path
      d="M24,-4 C32,-12 36,-24 38,-34 L48,-34 C50,-28 44,-12 38,2 Z"
      strokeWidth="0"
    />
    <path
      d="M40,-38 C46,-44 58,-42 64,-34 C66,-30 62,-27 58,-28 L46,-28 Z"
      strokeWidth="0"
    />
    <path d="M46,-42 L48,-48 L51,-42 Z" strokeWidth="0" />
    <g
      className="side-leg leg-a"
      strokeWidth="5.5"
      strokeLinecap="round"
      fill="none"
    >
      <path d="M-30,10 L-32,28 L-30,42" />
      <path d="M26,10 L28,28 L27,42" />
    </g>
    <path
      d="M-16,-6 C-8,-10 8,-10 16,-6 L18,12 C6,16 -6,16 -18,12 Z"
      fill={blanket}
      strokeWidth="0"
      opacity="0.9"
    />
    <path
      d="M-18,12 l0,6 M-10,14 l0,6 M-2,15 l0,6 M6,15 l0,6 M14,14 l0,6"
      stroke={blanket}
      strokeWidth="2"
      opacity="0.9"
    />
    {rider && (
      <g strokeWidth="0">
        <path d="M-12,-20 C-14,-34 -2,-40 2,-30 C6,-22 4,-20 6,-18 Z" />
        <circle cx="-3" cy="-42" r="6.5" />
        <path d="M-10,-47 C-6,-52 2,-51 4,-45 C2,-45 -6,-46 -10,-47 Z" />
      </g>
    )}
  </g>
);

/** Walking guide with a staff, facing right. Feet at y≈42. */
export const GuideSide = ({ tone }: { tone: string }) => (
  <g fill={tone} stroke={tone}>
    <path
      d="M14,-34 L20,44"
      strokeWidth="3"
      strokeLinecap="round"
      fill="none"
    />
    <g
      className="side-leg leg-b"
      strokeWidth="5"
      strokeLinecap="round"
      fill="none"
      opacity="0.85"
    >
      <path d="M-2,14 L-8,42" />
    </g>
    <path
      d="M-12,-14 C-14,-2 -16,14 -16,30 L12,30 C10,14 10,-2 8,-14 Z"
      strokeWidth="0"
    />
    <g
      className="side-leg leg-a"
      strokeWidth="5"
      strokeLinecap="round"
      fill="none"
    >
      <path d="M2,14 L10,42" />
    </g>
    <circle cx="-1" cy="-24" r="7.5" strokeWidth="0" />
    <path
      d="M-9,-27 C-7,-36 6,-36 8,-27 C4,-30 -4,-30 -9,-27 Z"
      strokeWidth="0"
    />
    <path
      d="M-8,-24 C-18,-22 -24,-26 -28,-22 C-22,-18 -14,-18 -8,-20 Z"
      strokeWidth="0"
      opacity="0.9"
    />
  </g>
);

// ---------- community layer ----------

/** A well seen from afar through the fog: a small glowing palm and stone ring. */
export const WellBeacon = () => (
  <g>
    <circle className="twinkle" cx="50" cy="52" r="40" fill="url(#starGlow)" />
    <circle
      cx="50"
      cy="62"
      r="17"
      fill="#c78d55"
      stroke="#7a4a2a"
      strokeWidth="2.5"
    />
    <circle cx="50" cy="62" r="11" fill="url(#pondGrad)" />
    <path
      d="M50,52 C51,42 48,36 45,31"
      stroke="#6a3b22"
      strokeWidth="3.4"
      fill="none"
      strokeLinecap="round"
    />
    {[-70, -25, 25, 70, 115, -115].map((r) => (
      <path
        key={r}
        transform={`translate(45,31) rotate(${r})`}
        d="M0,0 C5,-3 9,-1 13,4 C8,2 4,1 0,0 Z"
        fill="#5fb25a"
        stroke="#2f6b3a"
        strokeWidth="0.8"
      />
    ))}
  </g>
);

/** Bones where earlier caravans were lost. */
export const BoneMark = ({ count }: { count: number }) => (
  <g>
    <ellipse cx="50" cy="56" rx="34" ry="22" fill="#000" opacity="0.18" />
    <g transform="translate(18,18) scale(1.35)">
      <g fill="#f4ead2" stroke="#8d7a58" strokeWidth="2" strokeLinejoin="round">
        <path
          d="M12,34 L34,12"
          strokeWidth="9"
          strokeLinecap="round"
          stroke="#8d7a58"
        />
        <path
          d="M12,34 L34,12"
          strokeWidth="5.5"
          strokeLinecap="round"
          stroke="#f4ead2"
        />
        <circle cx="10" cy="30" r="5" />
        <circle cx="14" cy="38" r="5" />
        <circle cx="34" cy="10" r="5" />
        <circle cx="38" cy="18" r="5" />
      </g>
    </g>
    {count > 1 && (
      <g>
        <circle
          cx="78"
          cy="24"
          r="13"
          fill="#0f1a3a"
          stroke="#f4ead2"
          strokeWidth="2"
        />
        <text
          x="78"
          y="25"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="17"
          fontWeight="800"
          fill="#f4ead2"
        >
          {count}
        </text>
      </g>
    )}
  </g>
);

/** Faint hoof prints of earlier players. `level` 1..4 = how busy the tile is. */
export const CrowdPrints = ({
  level,
  glow,
}: {
  level: number;
  glow: boolean;
}) => (
  <g fill={glow ? '#f7d27a' : '#5a2a10'} opacity={0.16 + level * 0.12}>
    <ellipse cx="36" cy="64" rx="6" ry="9" transform="rotate(-12 36 64)" />
    <ellipse cx="46" cy="64" rx="6" ry="9" transform="rotate(-12 46 64)" />
    <ellipse cx="58" cy="38" rx="6" ry="9" transform="rotate(12 58 38)" />
    <ellipse cx="68" cy="38" rx="6" ry="9" transform="rotate(12 68 38)" />
  </g>
);

/** Small cracked-well icon for the "% dry" labels. */
export const DryWellIcon = ({ size, className }: IconProps) => (
  <svg viewBox="0 0 32 32" {...svgProps(size, className)}>
    <circle
      cx="16"
      cy="16"
      r="13"
      fill="#c78d55"
      stroke="#7a4a2a"
      strokeWidth="2.5"
    />
    <circle cx="16" cy="16" r="8" fill="#5a3d28" />
    <path
      d="M10,13 L15,17 L12,21 M17,9 L18,16 L23,19"
      stroke="#2d1d12"
      strokeWidth="1.8"
      fill="none"
      strokeLinecap="round"
    />
  </svg>
);

export const ChevronIcon = ({
  size,
  className,
  up,
}: IconProps & { up?: boolean }) => (
  <svg viewBox="0 0 24 24" {...svgProps(size, className)}>
    <path
      d={up ? 'M5,15 L12,8 L19,15' : 'M5,9 L12,16 L19,9'}
      fill="none"
      stroke="currentColor"
      strokeWidth="3.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const CheckIcon = ({ size, className }: IconProps) => (
  <svg viewBox="0 0 24 24" {...svgProps(size, className)}>
    <path
      d="M4,12.5 L10,18 L20,6"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

// ---------- encounters (100×100 box) ----------

/** A nomad's tent: dark wool with a pale stripe and a dark doorway. */
export const TentArt = () => (
  <g>
    <ellipse cx="50" cy="80" rx="40" ry="8" fill="#5a2d12" opacity="0.28" />
    <path
      d="M10,78 L30,36 Q50,22 70,36 L90,78 Z"
      fill="#6b4a32"
      stroke="#3b2418"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
    <path d="M10,78 L30,36 Q40,30 50,29 L50,78 Z" fill="#7d5a40" />
    <path
      d="M24,52 L76,52 M18,64 L82,64"
      stroke="#e9c48a"
      strokeWidth="4"
      strokeLinecap="round"
      opacity="0.9"
    />
    <path d="M42,78 L45,54 Q50,48 55,54 L58,78 Z" fill="#241309" />
    <path
      d="M50,29 L50,16"
      stroke="#3b2418"
      strokeWidth="3"
      strokeLinecap="round"
    />
    <path d="M50,16 L64,20 L50,25 Z" fill="#e0662b" />
  </g>
);

/** Left behind where thieves were met: a masked, turbaned face. */
export const ThiefMark = () => (
  <g>
    <circle cx="50" cy="54" r="24" fill="#0f1a3a" opacity="0.45" />
    <circle
      cx="50"
      cy="54"
      r="18"
      fill="#3b2a3e"
      stroke="#1a0f1c"
      strokeWidth="2"
    />
    <path d="M33,48 C40,36 60,36 67,48 C60,44 40,44 33,48 Z" fill="#7a2f3a" />
    <path d="M32,52 L68,52 L66,60 L34,60 Z" fill="#7a2f3a" />
    <rect x="38" y="53" width="24" height="5" rx="2.5" fill="#f4d9a0" />
    <circle cx="44" cy="55.5" r="1.6" fill="#1a0f1c" />
    <circle cx="56" cy="55.5" r="1.6" fill="#1a0f1c" />
    <path
      d="M26,30 L40,44 M74,30 L60,44"
      stroke="#c8c8d0"
      strokeWidth="3.4"
      strokeLinecap="round"
    />
  </g>
);

/** Left behind where a sandstorm struck: a swirl of wind. */
export const StormMark = () => (
  <g fill="none" strokeLinecap="round">
    <circle
      cx="50"
      cy="50"
      r="30"
      fill="#c9a76a"
      opacity="0.35"
      stroke="none"
    />
    <path
      d="M50,50 C58,50 62,40 54,34 C42,28 30,40 34,54 C38,70 62,72 72,56"
      stroke="#7a4a2a"
      strokeWidth="4.5"
    />
    <path
      d="M22,36 C30,32 38,32 44,34 M60,72 C68,74 76,72 82,68"
      stroke="#a8702f"
      strokeWidth="3.5"
    />
  </g>
);

/** What a mirage looks like once you reach it: dry, cracked ground. */
export const MirageDoneArt = () => (
  <g>
    <ellipse
      cx="50"
      cy="56"
      rx="34"
      ry="22"
      fill="#e6d3a2"
      stroke="#b98650"
      strokeWidth="2.5"
      strokeDasharray="6 5"
    />
    <path
      d="M30,52 L42,58 L36,66 M52,44 L56,58 L68,62 M64,48 L72,54"
      stroke="#9c7440"
      strokeWidth="2.4"
      fill="none"
      strokeLinecap="round"
    />
    <path
      d="M48,52 C48,44 46,40 44,36"
      stroke="#8a6a44"
      strokeWidth="3"
      fill="none"
      strokeLinecap="round"
    />
    <path
      d="M44,36 C40,36 36,40 36,44 M44,36 C48,34 52,36 54,40"
      stroke="#8a6a44"
      strokeWidth="2.2"
      fill="none"
      strokeLinecap="round"
    />
  </g>
);

/** A mirage seen from afar: a shimmering lake that looks too good to be true. */
export const MirageBeacon = () => (
  <g>
    <circle className="twinkle" cx="50" cy="54" r="46" fill="url(#starGlow)" />
    <ellipse
      cx="50"
      cy="60"
      rx="28"
      ry="14"
      fill="url(#pondGrad)"
      opacity="0.92"
      stroke="#bfeee9"
      strokeWidth="2"
    />
    <g
      className="twinkle"
      stroke="#e9fffb"
      strokeWidth="2.4"
      fill="none"
      strokeLinecap="round"
    >
      <path d="M32,56 q8,-5 16,0 t16,0" />
      <path d="M38,64 q6,-4 12,0 t12,0" />
    </g>
    {[
      [34, 42],
      [66, 40],
    ].map(([x, y]) => (
      <g key={`${x}`}>
        <path
          d={`M${x},${(y ?? 0) + 14} L${x},${y}`}
          stroke="#6a3b22"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {[-70, -25, 25, 70, 115, -115].map((r) => (
          <path
            key={r}
            transform={`translate(${x},${y}) rotate(${r})`}
            d="M0,0 C4,-2 8,-1 11,3 C7,1 3,1 0,0 Z"
            fill="#5fb25a"
            stroke="#2f6b3a"
            strokeWidth="0.8"
          />
        ))}
      </g>
    ))}
  </g>
);

/** One encounter as a round icon, for the choice cards. */
export const EncounterIcon = ({
  kind,
  size,
  className,
}: {
  kind: 'thieves' | 'storm' | 'tent' | 'mirage' | 'scorpion' | 'ruins';
  size?: number;
  className?: string;
}) => (
  <svg viewBox="0 0 100 100" {...svgProps(size ?? 64, className)}>
    {kind === 'thieves' && <ThiefMark />}
    {kind === 'storm' && <StormMark />}
    {kind === 'tent' && <TentArt />}
    {kind === 'mirage' && <MirageDoneArt />}
    {kind === 'scorpion' && <ScorpionMark />}
    {kind === 'ruins' && <RuinsArt />}
  </svg>
);

/** A glass of Mauritanian atay (tea) with a crown of foam. */
export const TeaIcon = ({ size, className }: IconProps) => (
  <svg viewBox="0 0 48 48" {...svgProps(size, className)}>
    <path
      d="M14,24 C14,16 20,14 20,10 M24,24 C24,17 30,14 28,8 M32,24 C32,18 36,16 35,12"
      fill="none"
      stroke="#fff"
      strokeOpacity="0.7"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <path
      d="M10,27 L38,27 L34,43 Q24,47 14,43 Z"
      fill="#d98b2e"
      stroke="#f4ead2"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <ellipse
      cx="24"
      cy="27"
      rx="14"
      ry="4"
      fill="#f6e3b0"
      stroke="#f4ead2"
      strokeWidth="2"
    />
    <path
      d="M16,33 C20,36 28,36 32,33"
      stroke="#8a4f12"
      strokeWidth="2"
      fill="none"
      strokeLinecap="round"
      opacity="0.6"
    />
  </svg>
);

const COMPASS_ANGLE = {
  N: 0,
  NE: 45,
  E: 90,
  SE: 135,
  S: 180,
  SW: 225,
  W: 270,
  NW: 315,
};

/** A small compass whose arrow points where the nomad said the oasis lies. */
export const CompassIcon = ({
  dir,
  degrees,
  size,
  className,
}: IconProps & { dir?: keyof typeof COMPASS_ANGLE; degrees?: number }) => (
  <svg viewBox="0 0 48 48" {...svgProps(size, className)}>
    <circle
      cx="24"
      cy="24"
      r="20"
      fill="#0f1a3a"
      stroke="#f2c36b"
      strokeWidth="3"
    />
    <g
      className="compass-needle"
      style={{
        transform: `rotate(${degrees ?? COMPASS_ANGLE[dir ?? 'N']}deg)`,
        transformOrigin: '24px 24px',
      }}
    >
      <path
        d="M24,7 L31,25 L24,21 L17,25 Z"
        fill="#ff8a00"
        stroke="#7a3a00"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path d="M24,41 L28,27 L24,30 L20,27 Z" fill="#f4ead2" opacity="0.8" />
    </g>
  </svg>
);

// ---------- scorpion, ruins and camel lives ----------

/** A scorpion seen from above, where one stung a camel. */
export const ScorpionMark = () => (
  <g>
    <ellipse cx="50" cy="60" rx="30" ry="22" fill="#000" opacity="0.16" />
    <g stroke="#3b2a1a" strokeWidth="3" strokeLinecap="round" fill="none">
      <path d="M42,52 L28,48 M42,58 L26,60 M42,64 L28,72 M58,52 L72,48 M58,58 L74,60 M58,64 L72,72" />
    </g>
    <path
      d="M50,66 C50,82 70,78 70,60 C70,46 62,40 60,30"
      stroke="#5a3a1a"
      strokeWidth="6"
      fill="none"
      strokeLinecap="round"
    />
    <path
      d="M60,30 L66,22 L56,26 Z"
      fill="#c0392b"
      stroke="#7a1a10"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <ellipse
      cx="50"
      cy="56"
      rx="12"
      ry="16"
      fill="#6b4a22"
      stroke="#3b2a1a"
      strokeWidth="2"
    />
    <path
      d="M40,52 L60,52 M40,58 L60,58 M42,64 L58,64"
      stroke="#3b2a1a"
      strokeWidth="1.6"
      opacity="0.7"
    />
    <path
      d="M42,44 C32,40 28,30 36,26 C38,32 42,36 46,38 Z M58,44 C68,40 72,30 64,26 C62,32 58,36 54,38 Z"
      fill="#6b4a22"
      stroke="#3b2a1a"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <circle cx="46" cy="46" r="1.6" fill="#ffd27a" />
    <circle cx="54" cy="46" r="1.6" fill="#ffd27a" />
  </g>
);

/** Ancient ruins in the Chinguetti stone style: a broken tower, a low arch, a glowing scroll. */
export const RuinsArt = () => (
  <g>
    <ellipse cx="50" cy="84" rx="42" ry="8" fill="#5a2d12" opacity="0.28" />
    <clipPath id="ruinsClip">
      <path d="M58,84 L60,36 L65,30 L68,35 L74,24 L80,32 L83,30 L85,84 Z" />
    </clipPath>
    <path
      d="M58,84 L60,36 L65,30 L68,35 L74,24 L80,32 L83,30 L85,84 Z"
      fill="#c98a4f"
    />
    <g clipPath="url(#ruinsClip)">
      {Array.from({ length: 12 }, (_, i) => (
        <rect
          key={i}
          x="55"
          y={22 + i * 5.4}
          width="34"
          height="4.6"
          fill={i % 3 === 0 ? '#b3743f' : i % 3 === 1 ? '#d99a5c' : '#c2814a'}
        />
      ))}
    </g>
    <path
      d="M58,84 L60,36 L65,30 L68,35 L74,24 L80,32 L83,30 L85,84 Z"
      fill="none"
      stroke="#7a4a2a"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <path
      d="M10,84 L10,52 L14,48 L20,50 L24,46 L40,46 L44,52 L48,84 Z"
      fill="#e8b765"
      stroke="#a8702f"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <path d="M20,84 L20,66 a8,9 0 0 1 16,0 L36,84 Z" fill="#3a2214" />
    <rect
      x="46"
      y="78"
      width="9"
      height="6"
      rx="1.5"
      fill="#d99a5c"
      stroke="#7a4a2a"
      strokeWidth="1.4"
    />
    <rect
      x="3"
      y="80"
      width="8"
      height="5"
      rx="1.5"
      fill="#c2814a"
      stroke="#7a4a2a"
      strokeWidth="1.2"
    />
    <g className="twinkle">
      <circle cx="44" cy="82" r="9" fill="url(#starGlow)" />
      <rect
        x="39"
        y="78"
        width="10"
        height="6"
        rx="3"
        fill="#f6e3b0"
        stroke="#a8702f"
        strokeWidth="1.2"
      />
    </g>
  </g>
);

/** A rolled manuscript, for the discovery message. */
export const ManuscriptIcon = ({ size, className }: IconProps) => (
  <svg viewBox="0 0 48 48" {...svgProps(size, className)}>
    <rect
      x="8"
      y="12"
      width="32"
      height="24"
      rx="4"
      fill="#f6e3b0"
      stroke="#a8702f"
      strokeWidth="2.4"
    />
    <ellipse
      cx="9"
      cy="24"
      rx="4"
      ry="12"
      fill="#e9c48a"
      stroke="#a8702f"
      strokeWidth="2.4"
    />
    <ellipse
      cx="39"
      cy="24"
      rx="4"
      ry="12"
      fill="#e9c48a"
      stroke="#a8702f"
      strokeWidth="2.4"
    />
    <path
      d="M17,19 L33,19 M17,25 L30,25 M17,31 L33,31"
      stroke="#7a4a2a"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
  </svg>
);

/** One camel of the caravan, as a life. Lost camels are drawn as an empty outline. */
export const CamelPip = ({
  alive,
  size,
}: {
  alive: boolean;
  size?: number;
}) => (
  <svg
    viewBox="-46 -56 118 104"
    {...svgProps(size ?? 28, undefined)}
    opacity={alive ? 1 : 0.35}
  >
    {alive ? (
      <CamelSide tone="#f2c36b" blanket="#e0662b" />
    ) : (
      <g opacity="0.8">
        <CamelSide tone="#8d95b5" blanket="#8d95b5" />
      </g>
    )}
  </svg>
);

// ---------- travelers' signs ----------

type SignDir = keyof typeof COMPASS_ANGLE;

/** The picture on a sign's wooden plank, drawn around (0,0). */
const SignGlyph = ({
  kind,
  dir,
}: {
  kind: 'thieves' | 'well' | 'oasis' | 'danger';
  dir: SignDir | null;
}) => {
  if (kind === 'thieves') {
    return (
      <g>
        <path
          d="M-12,-12 L12,12 M12,-12 L-12,12"
          stroke="#e0503a"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <circle cx="-13" cy="-13" r="3.4" fill="#fff1cf" />
        <circle cx="13" cy="-13" r="3.4" fill="#fff1cf" />
      </g>
    );
  }
  if (kind === 'well') {
    return (
      <path
        d="M0,-15 C-10,-3 -14,3 -14,8 a14,14 0 0 0 28,0 C14,3 10,-3 0,-15 Z"
        fill="#6ccdf2"
        stroke="#1f6c94"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
    );
  }
  if (kind === 'oasis') {
    return (
      <path
        transform={`rotate(${COMPASS_ANGLE[dir ?? 'N']})`}
        d="M0,-16 L12,2 L4,2 L4,15 L-4,15 L-4,2 L-12,2 Z"
        fill="#5fcf80"
        stroke="#1f6b3a"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
    );
  }
  return (
    <g>
      <path
        d="M0,-16 L16,13 L-16,13 Z"
        fill="#ffcf3a"
        stroke="#7a5a00"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <rect x="-2" y="-6" width="4" height="11" rx="2" fill="#3b2a00" />
      <circle cy="9" r="2.2" fill="#3b2a00" />
    </g>
  );
};

/** A wooden signpost a traveler left on a tile. `count` shows when several left the same one. */
export const SignPost = ({
  kind,
  dir,
  count,
}: {
  kind: 'thieves' | 'well' | 'oasis' | 'danger';
  dir: SignDir | null;
  count: number;
}) => (
  <g>
    <ellipse cx="50" cy="88" rx="22" ry="5" fill="#5a2d12" opacity="0.3" />
    <rect
      x="45"
      y="40"
      width="10"
      height="48"
      rx="2"
      fill="#7a4a2a"
      stroke="#3b2418"
      strokeWidth="2"
    />
    <g transform="rotate(-4 50 30)">
      <rect
        x="12"
        y="8"
        width="76"
        height="44"
        rx="8"
        fill="#b57a3e"
        stroke="#5a3a1a"
        strokeWidth="3.4"
      />
      <path
        d="M20,16 L80,16 M20,44 L80,44"
        stroke="#8a5a2a"
        strokeWidth="2"
        opacity="0.6"
      />
      <circle cx="20" cy="30" r="2.2" fill="#3b2418" />
      <circle cx="80" cy="30" r="2.2" fill="#3b2418" />
      <g transform="translate(50,30)">
        <SignGlyph kind={kind} dir={dir} />
      </g>
    </g>
    {count > 1 && (
      <g>
        <circle
          cx="86"
          cy="12"
          r="12"
          fill="#0f1a3a"
          stroke="#fff1cf"
          strokeWidth="2"
        />
        <text
          x="86"
          y="13"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="15"
          fontWeight="800"
          fill="#fff1cf"
        >
          {count}
        </text>
      </g>
    )}
  </g>
);

/** A sign's picture as a round icon, for buttons. */
export const SignIcon = ({
  kind,
  size,
  className,
}: {
  kind: 'thieves' | 'well' | 'oasis' | 'danger';
  size?: number;
  className?: string;
}) => (
  <svg viewBox="0 0 100 100" {...svgProps(size ?? 40, className)}>
    <SignPost kind={kind} dir="N" count={1} />
  </svg>
);
