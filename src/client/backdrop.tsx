import { hashString, mulberry32 } from '../shared/puzzle';

const r = mulberry32(hashString('backdrop'));
const STARS = Array.from({ length: 60 }, () => ({
  x: r() * 400,
  y: r() * 560,
  s: 0.5 + r() * r() * 2.2,
  twinkle: r() > 0.6,
  d: r() * 4,
}));

/** Full-screen night sky that settles into warm dunes at the bottom. */
export const Backdrop = () => (
  <svg
    className="absolute inset-0 h-full w-full"
    viewBox="0 0 400 800"
    preserveAspectRatio="xMidYMax slice"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="bdSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#060b22" />
        <stop offset="0.55" stopColor="#14235a" />
        <stop offset="0.78" stopColor="#4a2a5e" />
        <stop offset="0.92" stopColor="#c8583a" />
        <stop offset="1" stopColor="#f0a35e" />
      </linearGradient>
    </defs>
    <rect width="400" height="800" fill="url(#bdSky)" />
    {STARS.map((s, i) => (
      <circle
        key={i}
        cx={s.x}
        cy={s.y}
        r={s.s}
        fill="#f7d27a"
        className={s.twinkle ? 'twinkle' : undefined}
        style={{ animationDelay: `${s.d}s` }}
      />
    ))}
    <path
      d="M0,700 C70,676 130,684 200,694 C270,704 330,672 400,684 L400,800 L0,800 Z"
      fill="#9c4a4e"
    />
    <path
      d="M0,730 C60,712 140,716 210,730 C280,744 340,722 400,716 L400,800 L0,800 Z"
      fill="#d9783f"
    />
    <path
      d="M0,760 C80,744 150,748 230,760 C300,770 350,758 400,752 L400,800 L0,800 Z"
      fill="#f0a35e"
    />
    <path
      d="M0,786 C100,774 200,776 400,780 L400,800 L0,800 Z"
      fill="#7a3a2c"
    />
  </svg>
);
