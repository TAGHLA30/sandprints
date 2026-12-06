import './index.css';

import { requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { SplashResponse } from '../shared/api';
import { formatDay } from '../shared/puzzle';
import { CamelSide, GuideSide, HoofprintsIcon } from './art';

const useSplash = () => {
  const [data, setData] = useState<SplashResponse | null>(null);
  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch('/api/splash');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json: SplashResponse = await res.json();
        setData(json);
      } catch (err) {
        console.error('Failed to load splash data', err);
      }
    };
    void load();
  }, []);
  return data;
};

const SILHOUETTE = '#3b1a2e';
const SILHOUETTE_SOFT = '#5a2a42';

/** The scene is 800 wide so tall, square and wide feed shapes all crop well. */
const SCENE_W = 800;
const SCENE_H = 300;
/** The 400-wide centre piece sits in the middle of the scene. */
const CENTRE = 200;

/** Crest line the caravan walks on: y at a given x (matches the dune path below). */
const crestY = (x: number) => 222 - 0.065 * x;

type Walker = {
  x: number;
  scale: number;
  kind: 'guide' | 'camel';
  delay: number;
};

/** A tight caravan in the middle of the scene, guide leading on the right. */
const WALKERS: Walker[] = [
  { x: 112, scale: 0.46, kind: 'camel', delay: 0.36 },
  { x: 172, scale: 0.46, kind: 'camel', delay: 0.24 },
  { x: 232, scale: 0.46, kind: 'camel', delay: 0.12 },
  { x: 292, scale: 0.48, kind: 'guide', delay: 0 },
];

/** Dunes and ground. Drawn once in the middle and mirrored on both sides. */
const Dunes = () => (
  <g>
    <path
      d="M0,196 C40,172 80,176 120,186 C170,198 210,168 262,170 C320,172 360,190 400,184 L400,300 L0,300 Z"
      fill="#a46a9e"
    />
    <path
      d="M0,206 C60,190 120,196 170,204 C230,214 290,190 350,194 C375,196 390,200 400,200 L400,300 L0,300 Z"
      fill="#d9707a"
    />
    <path
      d="M0,222 C120,216 280,200 400,196 L400,300 L0,300 Z"
      fill="url(#spDuneNear)"
    />
    <path
      d="M0,222 C120,216 280,200 400,196"
      fill="none"
      stroke="#ffc27a"
      strokeWidth="2.4"
    />
    <path
      d="M30,250 C120,236 220,232 330,222"
      fill="none"
      stroke="#ffd69a"
      strokeOpacity="0.35"
      strokeWidth="1.6"
    />
    <path
      d="M60,262 C150,250 250,246 380,236"
      fill="none"
      stroke="#7a2f3a"
      strokeOpacity="0.25"
      strokeWidth="1.6"
    />
    <path
      d="M0,262 C80,248 170,262 250,270 C320,276 370,266 400,258 L400,300 L0,300 Z"
      fill="#8a3a44"
    />
  </g>
);

const SunsetScene = () => (
  <svg
    className="absolute inset-0 h-full w-full"
    viewBox={`0 0 ${SCENE_W} ${SCENE_H}`}
    preserveAspectRatio="xMidYMax slice"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="spSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#5b3f9a" />
        <stop offset="0.3" stopColor="#b2589a" />
        <stop offset="0.55" stopColor="#ee7f6a" />
        <stop offset="0.8" stopColor="#ffb868" />
        <stop offset="1" stopColor="#ffd98a" />
      </linearGradient>
      <radialGradient id="spSun" cx="0.5" cy="0.45" r="0.55">
        <stop offset="0" stopColor="#fff6d0" />
        <stop offset="0.75" stopColor="#ffdc84" />
        <stop offset="1" stopColor="#ffc360" />
      </radialGradient>
      <radialGradient id="spGlow" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#ffe3a0" stopOpacity="0.75" />
        <stop offset="1" stopColor="#ffe3a0" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="spDuneNear" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f08a52" />
        <stop offset="1" stopColor="#b8503e" />
      </linearGradient>
    </defs>

    <rect width={SCENE_W} height={SCENE_H} fill="url(#spSky)" />

    {/* sun */}
    <circle
      className="sun-breathe"
      cx={CENTRE + 205}
      cy="176"
      r="118"
      fill="url(#spGlow)"
    />
    <circle cx={CENTRE + 205} cy="176" r="62" fill="url(#spSun)" />

    {/* flat painted clouds */}
    <g className="cloud-drift" fill="#f6a0a8" opacity="0.7">
      <path d="M20,96 C50,84 110,90 150,98 C110,104 60,106 20,96 Z" />
      <path
        d="M250,70 C290,60 350,66 390,76 C350,82 296,84 250,70 Z"
        fill="#c78ab8"
        transform="translate(300,0)"
      />
      <path
        d="M20,96 C50,84 110,90 150,98 C110,104 60,106 20,96 Z"
        transform="translate(620,20)"
      />
    </g>
    <g className="cloud-drift" fill="#ffc08a" opacity="0.6">
      <path
        d="M130,142 C170,134 230,138 270,146 C230,152 170,152 130,142 Z"
        transform="translate(200,0)"
      />
    </g>

    {/* ground: the centre piece plus mirrored copies so the sides join up */}
    <g transform={`translate(${CENTRE},0)`}>
      <Dunes />
    </g>
    <g transform={`translate(${CENTRE},0) scale(-1,1)`}>
      <Dunes />
    </g>
    <g transform={`translate(${SCENE_W + CENTRE},0) scale(-1,1)`}>
      <Dunes />
    </g>

    {/* the caravan: three camels with riders, and the guide leading */}
    <g transform={`translate(${CENTRE},0)`}>
      {WALKERS.map((w, i) => {
        const y = crestY(w.x) - 42 * w.scale;
        return (
          <g key={i} transform={`translate(${w.x},${y}) scale(${w.scale})`}>
            <g
              className="caravan-bob"
              style={{ animationDelay: `${w.delay}s` }}
            >
              {w.kind === 'guide' ? (
                <GuideSide tone={SILHOUETTE} />
              ) : (
                <CamelSide rider tone={SILHOUETTE} blanket={SILHOUETTE_SOFT} />
              )}
            </g>
          </g>
        );
      })}
      <g stroke="#5a2432" strokeWidth="1.6" strokeLinecap="round" fill="none">
        <path d="M44,284 q-4,-14 -12,-20 M44,284 q0,-16 -2,-24 M44,284 q4,-12 11,-17 M44,284 q8,-8 16,-10" />
        <path d="M338,280 q-3,-11 -9,-16 M338,280 q1,-13 0,-20 M338,280 q4,-10 9,-14" />
      </g>
    </g>
  </svg>
);

export const Splash = () => {
  const data = useSplash();
  const crossed = data?.crossedToday ?? null;
  return (
    <div className="relative h-full min-h-screen w-full select-none overflow-hidden">
      <SunsetScene />
      <div className="relative z-10 flex h-full min-h-screen flex-col items-center justify-between px-4 py-5 text-center">
        <header className="flex flex-col items-center gap-1.5">
          <p className="text-[11px] font-bold uppercase tracking-[0.4em] text-[#ffe9bd]">
            Sandprints
          </p>
          <h1
            className="font-serif text-6xl font-extrabold leading-none text-[#fff6dd]"
            style={{ textShadow: '0 3px 14px rgba(70,20,70,0.55)' }}
          >
            Day #{data ? data.day : '…'}
          </h1>
          {data && (
            <p
              className="text-base font-bold text-[#ffe9bd]"
              style={{ textShadow: '0 2px 8px rgba(70,20,70,0.6)' }}
            >
              {formatDay(data.day)}
            </p>
          )}
          <p className="mt-1 flex min-h-[28px] items-center gap-2 rounded-full bg-[#3b1a2e]/60 px-3.5 py-1 text-sm font-bold text-[#fff1cf] backdrop-blur-sm">
            <HoofprintsIcon size={18} className="text-[#ffd27a]" />
            {crossed === null
              ? '…'
              : crossed === 0
                ? 'Be the first to cross today'
                : `${crossed} ${crossed === 1 ? 'player has' : 'players have'} crossed today`}
          </p>
        </header>
        <button
          className="cursor-pointer rounded-full border-2 border-[#ffd27a] bg-gradient-to-b from-[#4a2038] to-[#2e1222] px-8 py-3 text-lg font-extrabold text-[#ffe9bd] shadow-[0_8px_24px_rgba(46,18,34,0.55)] transition active:scale-95"
          onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
        >
          Start today&apos;s journey
        </button>
      </div>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
