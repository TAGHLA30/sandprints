import './index.css';

import { requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { SplashResponse } from '../shared/api';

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

export const Splash = () => {
  const data = useSplash();
  return (
    <div
      className="flex h-full min-h-screen flex-col items-center justify-center gap-4 text-center text-white"
      style={{
        background:
          'linear-gradient(180deg, #0f1a3a 0%, #5b2a5e 55%, #e0662b 85%, #e9c48a 100%)',
      }}
    >
      <div className="text-6xl">🐪</div>
      <h1 className="font-serif text-5xl font-bold">
        Day #{data ? data.day : '…'}
      </h1>
      <p className="text-sm text-white/90">
        {data ? `${data.crossedToday} crossed today` : ' '}
      </p>
      <button
        className="cursor-pointer rounded-full bg-[#2e1622] px-7 py-3 font-semibold text-amber-100 shadow-lg"
        onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
      >
        Start today&apos;s journey
      </button>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
