import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

/* The Studio's records and how they are saved, shared by every section.
   Same behaviour as the live Studio: a lost connection keeps the form, a locked Studio asks for the PIN
   and then carries on, and an action sent twice (a retry) is applied once (same requestId). */
const Ctx = createContext(null);
export const useStudio = () => useContext(Ctx);

export function StudioProvider({ children, onPin }) {
  const [data, setData] = useState(null);
  const [notice, setNotice] = useState('');
  const [toast, setToast] = useState({ text: '', show: false });
  const [synced, setSynced] = useState(null);
  const [form, setForm] = useState(null);
  // A product line that needs a recipe before it can be baked (shown on the Production page).
  const [blocked, setBlocked] = useState(null);
  // Work handed from one section to another (e.g. "create this recipe" from Production to Recipes).
  const handoff = useRef({});
  const handlers = useRef({});
  const pending = useRef(null);
  const toastTimer = useRef(0);

  const say = useCallback(text => {
    setToast({ text, show: true });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(t => ({ ...t, show: false })), 3200);
  }, []);

  const api = useCallback(async function api(path, body) {
    let r;
    try {
      r = await fetch(path, { signal: AbortSignal.timeout(20000), credentials: 'same-origin', ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
    } catch { throw Error('Connection lost. Your form has been kept. Reconnect and try again.'); }
    let d;
    try { d = await r.json(); } catch { throw Error('The server could not respond. Your form has been kept. Please try again.'); }
    if (r.status === 423 && path !== '/api/admin/pin') { await onPin(); return api(path, body); }
    if (!r.ok) {
      if (r.status === 401) setNotice('Sign in with an authorized Studio account to manage Kezetuh.');
      throw Object.assign(Error(d.error || 'Unable to save.'), { status: r.status });
    }
    return d;
  }, [onPin]);

  // The newest records at once (before React redraws), for the code moved over from the live Studio, which reads them straight after a save.
  const latest = useRef(null);
  const accept = useCallback(d => {
    if (d.state) window.KezetuhSite.useLists(d.state.site);
    latest.current = { ...latest.current, ...d, costs: d.costs || latest.current?.costs || {} };
    setData(latest.current);
    setSynced(new Date());
  }, []);
  const current = useCallback(() => latest.current, []);

  const reload = useCallback(async () => { accept(await api('/api/admin/state')); setNotice(''); }, [api, accept]);

  /* Saves one action. The server applies it to the newest records, so another device's save never blocks it. */
  const mutate = useCallback(async (type, d) => {
    const key = JSON.stringify({ type, data: d });
    if (pending.current?.key !== key) pending.current = { key, id: crypto.randomUUID() };
    const result = await api('/api/admin/action', { type, data: d, revision: data?.revision, requestId: pending.current.id });
    pending.current = null;
    accept(result);
    return result;
  }, [api, accept, data?.revision]);

  /* Buttons call act(action, id). Sections register what their actions do; anything not moved yet opens in the current Studio. */
  const act = useCallback(async (action, id, button) => {
    const h = handlers.current[action] || fallbacks.current[action];
    if (h) {
      try { await h(id, button); } catch (e) { say(e.message); }
      return;
    }
    const page = { order: 'orders', stall: 'stalls', run: 'production', recipe: 'recipes', ingredient: 'ingredients', purchase: 'ingredients', product: 'products', reminder: 'reminders', offers: 'offers', settings: 'settings', finance: 'finance', expense: 'finance', money: 'finance' }[action.split('.')[0]] || location.hash.slice(1) || 'overview';
    location.href = '/admin#' + page;
  }, [say]);
  const register = useCallback(map => Object.assign(handlers.current, map), []);
  /* Studio-wide fallbacks (e.g. open an order from Overview): used only where no section has its own handler. */
  const fallbacks = useRef({});
  const registerFallback = useCallback(map => Object.assign(fallbacks.current, map), []);
  /* One dialog for every Studio form: openForm({ title, body, save(formData), label }). save may throw; its message shows in the form. */
  const saveAgain = useRef('');
  const openForm = useCallback(f => { saveAgain.current = ''; setForm({ label: 'Save', ...f, key: Date.now() }); }, []);
  /* An unusual entry (a free purchase, an odd price) asks once; pressing Save again keeps it. */
  const askAgain = useCallback((key, message) => { if (saveAgain.current === key) return; saveAgain.current = key; throw Error(message); }, []);
  const closeForm = useCallback(() => setForm(null), []);
  /* A form whose title follows what it is editing (e.g. a recipe that does not exist yet). */
  const retitle = useCallback(title => setForm(f => (f && f.title !== title ? { ...f, title } : f)), []);
  /* "Are you sure?" forms that save one action. */
  const confirmAction = useCallback((title, copy, type, d, reason = false) => openForm({
    title, label: 'Confirm',
    body: <><p>{copy}</p>{reason ? <div className="full"><label htmlFor="f-reason">Reason</label><textarea id="f-reason" name="reason"></textarea></div> : null}</>,
    save: f => mutate(type, { ...d, ...Object.fromEntries(f.entries()) })
  }), [openForm, mutate]);

  const value = useMemo(() => ({
    data, state: data?.state, summary: data?.summary, costs: data?.costs || {}, revision: data?.revision,
    api, reload, mutate, act, register, registerFallback, say, toast, notice, setNotice, synced, form, openForm, closeForm, confirmAction, blocked, setBlocked, askAgain, handoff, retitle, current
  }), [data, api, reload, mutate, act, register, registerFallback, say, toast, notice, synced, form, openForm, closeForm, confirmAction, blocked, askAgain]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
