import { useEffect, useRef, useState } from 'react';

/* The Studio PIN screen: 4 digits, a keypad, and "Forgot PIN?" (a new PIN only just after signing in afresh).
   Same markup and wording as the live Studio's pin-lock dialog. */
async function pinPost(body) {
  const r = await fetch('/api/admin/pin', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(d.error || 'Could not check the PIN. Please try again.');
  return d;
}

export default function PinLock({ onDone }) {
  const box = useRef(null), card = useRef(null);
  const [typed, setTypedState] = useState('');
  // Digits are kept in a ref as well, so presses quicker than a redraw are never lost.
  const typedNow = useRef(''), busyNow = useRef(false);
  const setTyped = v => { typedNow.current = v; setTypedState(v); };
  const [mode, setMode] = useState('unlock');
  const [first, setFirst] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState(false);
  const [forgot, setForgot] = useState(true);
  const title = mode === 'unlock' ? 'Enter Your PIN' : mode === 'again' ? 'Type It Again' : 'Choose A New PIN';

  useEffect(() => { box.current.showModal(); }, []);
  const shake = () => { const c = card.current; c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); };

  async function full(pin) {
    setBusy(true); busyNow.current = true;
    try {
      if (mode === 'unlock') { await pinPost({ action: 'unlock', pin }); box.current.close(); onDone(); return; }
      if (mode === 'new') { setFirst(pin); setTyped(''); setMode('again'); setNote(''); return; }
      if (pin !== first) { setTyped(''); setFirst(''); setMode('new'); setNote('Those two did not match. Start again.'); return; }
      await pinPost({ action: 'set', pin, reset: true });
      box.current.close(); onDone();
    } catch (err) { setTyped(''); setNote(err.message); shake(); }
    finally { setBusy(false); busyNow.current = false; }
  }
  function press(key) {
    if (busyNow.current) return;
    const typed = typedNow.current;
    const next = key === 'del' ? typed.slice(0, -1) : typed.length < 4 ? typed + key : typed;
    if (next.length && mode === 'unlock') setNote('');
    setTyped(next);
    if (next.length === 4) full(next);
  }
  async function forgotPin() {
    let info = {};
    try { info = await (await fetch('/api/admin/pin', { credentials: 'same-origin' })).json(); } catch {}
    setTyped('');
    if (info.canReset) { setMode('new'); setNote('You have just signed in, so you can set a new PIN now.'); setForgot(false); }
    else { setNote('Sign out, then sign in again with your email code. For ten minutes after that you can set a new PIN here.'); setOut(true); }
  }
  return (
    <dialog id="pin-lock" ref={box} onCancel={e => e.preventDefault()}
      onKeyDown={e => { if (/^\d$/.test(e.key)) { e.preventDefault(); press(e.key); } else if (e.key === 'Backspace') { e.preventDefault(); press('del'); } }}>
      <div className="pin-card" ref={card}>
        <span className="pin-brand">Kezetuh</span>
        <h2 id="pin-title">{title}</h2>
        <div className="pin-dots" aria-hidden="true">{[0, 1, 2, 3].map(i => <i key={i} className={i < typed.length ? 'on' : undefined}></i>)}</div>
        <p className="pin-note" role="status" aria-live="polite">{note}</p>
        <div className="pin-pad">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, 'del'].map((k, i) => k === '' ? <span key={i}></span>
            : <button type="button" key={i} data-key={k} aria-label={k === 'del' ? 'Delete' : undefined} onClick={() => press(String(k))}>{k === 'del' ? '⌫' : k}</button>)}
        </div>
        <button type="button" className="text-button" id="pin-forgot" hidden={!forgot} onClick={forgotPin}>Forgot PIN?</button>
        <a className="secondary" id="pin-out" href="/cdn-cgi/access/logout" hidden={!out}>Sign Out</a>
      </div>
    </dialog>
  );
}
