import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// Placeholder: the real game grid arrives in checkpoint 3.
export const App = () => (
  <div className="flex min-h-screen items-center justify-center bg-[#0f1a3a] text-[#e9c48a]">
    Sandprints
  </div>
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
