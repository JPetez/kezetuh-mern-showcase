import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { polish } from './polish.js';
import { useStudio } from './StudioContext.jsx';
import { Icon } from './ui.jsx';

/* The Studio's form dialog (#editor), as on the live Studio: the error shows inside the form, the form cannot be
   closed while saving or uploading, and "Saved successfully." follows a save.
   A form is either React content (body) or, for the product editor moved over from the live Studio, HTML (html)
   that its own code then wires up; that code may write the error line and the Save button itself, so both are
   set directly rather than drawn by React. */
export default function FormDialog() {
  const { form, closeForm, say } = useStudio();
  const box = useRef(null), errorLine = useRef(null), saveButton = useRef(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (form) { setError(''); setBusy(false); if (!box.current.open) box.current.showModal(); box.current.scrollTop = 0; polish(); }
    else if (box.current?.open) box.current.close();
  }, [form]);
  useLayoutEffect(() => { errorLine.current.textContent = error; }, [error]);
  useLayoutEffect(() => { saveButton.current.disabled = busy; }, [busy]);
  // The same finishing touches as the page (one-line labels, fitted buttons and figures), inside the form too.
  useLayoutEffect(() => { if (box.current?.open) polish(); });
  useEffect(() => {
    let frame = 0;
    const obs = new MutationObserver(() => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; polish(); }); });
    obs.observe(box.current, { childList: true, subtree: true, characterData: true });
    return () => obs.disconnect();
  }, []);
  const working = () => busy || saveButton.current?.disabled;
  const close = () => { if (working()) { say('Please wait for saving to finish.'); return; } closeForm(); };
  async function submit(e) {
    e.preventDefault();
    if (!form?.save) return;
    setError(''); errorLine.current.textContent = ''; setBusy(true); saveButton.current.disabled = true;
    try { await form.save(new FormData(e.target)); closeForm(); say('Saved successfully.'); }
    catch (err) { setError(err.message); errorLine.current.textContent = err.message; }
    finally { setBusy(false); saveButton.current.disabled = false; }
  }
  return (
    <dialog id="editor" ref={box} aria-labelledby="dialog-title" className={form?.wide ? 'wide' : undefined}
      onCancel={e => { e.preventDefault(); close(); }} onClose={() => form && closeForm()}>
      <div className="dialog-head">
        <div><span className="eyebrow">Kezetuh Studio</span><h2 id="dialog-title">{form?.title}</h2></div>
        <button type="button" className="icon" id="close-dialog" aria-label="Close dialog" title="Close dialog" onClick={close}><Icon name="close" /></button>
      </div>
      <form id="edit-form" key={form?.key} onSubmit={submit}>
        {form?.html != null ? <div id="form-fields" dangerouslySetInnerHTML={{ __html: form.html }} /> : <div id="form-fields">{form?.body}</div>}
        <p id="form-error" className="error" role="alert" ref={errorLine}></p>
        <div className="dialog-actions">
          <button type="button" id="cancel-dialog" className="secondary" onClick={close}>Cancel</button>
          <button type="submit" className="primary" id="save-button" ref={saveButton} hidden={!form?.save}>{form?.label || 'Save'}</button>
        </div>
      </form>
    </dialog>
  );
}
