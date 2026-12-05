import '../storefront/legacy.js';
import React, { useCallback, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { StudioProvider } from './StudioContext.jsx';
import Studio from './Studio.jsx';
import PinLock from './PinLock.jsx';
/* The live Studio's stylesheets, unchanged and in the live page's order. */
import './studio-before.css';
import '../../../site-live/quantity.css';
import './studio-after.css';

function App() {
  // The PIN screen appears whenever the server says the Studio is locked; every waiting request carries on once it is entered.
  const [locked, setLocked] = useState(false);
  const waiting = useRef(null), release = useRef(null);
  const onPin = useCallback(() => {
    waiting.current ||= new Promise(done => { release.current = done; });
    setLocked(true);
    return waiting.current;
  }, []);
  const unlocked = () => { setLocked(false); release.current?.(); waiting.current = null; };
  return (
    <StudioProvider onPin={onPin}>
      <Studio />
      {locked ? <PinLock onDone={unlocked} /> : null}
    </StudioProvider>
  );
}

document.body.classList.add('studio-theme');
createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
/* The live Studio's own dropdowns and date pickers (they enhance every select and date box as it appears). */
import('../../../site-live/pickers.js');
