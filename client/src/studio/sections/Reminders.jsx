import { useEffect } from 'react';
import { useStudio } from '../StudioContext.jsx';
import { Button, Empty, Field, Overdue, PageActions, Panel, Table } from '../ui.jsx';
import { amt, dateOnly, dt, localTime, utc } from '../format.js';
import { alarmsOn, enableAlarm, installApp, sound } from '../alarms.js';

/* Reminders: the shopping list worked out from stock, purchase reminders, and this device's alarm settings. */
export default function Reminders() {
  const { state, summary, register, mutate, openForm, confirmAction, say } = useStudio();
  useEffect(() => { register({
    'reminder.new': () => openForm({
      title: 'Purchase reminder',
      body: <div className="form-grid"><Field name="title" label="What do you need to buy?" required full /><Field name="due" label="Remind at (India)" value={localTime()} type="datetime-local" required /></div>,
      save: f => mutate('reminder.save', { title: f.get('title'), due: utc(f.get('due')) })
    }),
    'reminder.done': async id => { await mutate('reminder.done', { id }); say('Reminder completed.'); },
    'reminder.remove': id => confirmAction('Remove reminder', 'Remove this reminder? If you have bought the item, use Done instead.', 'reminder.delete', { id }),
    'alarm.test': async () => { await enableAlarm(); sound(); say('Test alarm played.'); },
    'app.install': async () => { if (!(await installApp())) say('Use your browser menu: Install app or Add to Home Screen.'); }
  }); });
  const open = state.reminders.filter(r => !r.done);
  return (
    <>
      <PageActions><Button action="reminder.new" cls="primary">New reminder</Button></PageActions>
      <Panel title="Shopping list">
        {summary.shopping.length ? (
          <Table labels={['Ingredient', 'In stock', 'Upcoming recipes', 'Suggested buy', 'Actions']} caption="Suggested ingredient purchases" numeric={[1, 2, 3]}
            rows={summary.shopping.map(item => [
              <><strong>{item.name}</strong><small>{item.purchaseDate ? 'Planned ' + dateOnly(item.purchaseDate) : 'Low stock / order shortage'}</small></>,
              amt(item.stock, item.unit), amt(item.needed, item.unit), amt(item.buy, item.unit),
              <div className="actions"><Button action="purchase.new" id={item.id} cls="small">Record purchase</Button></div>
            ])} />
        ) : <Empty title="No stock reminders" text="Low stock and planned purchases appear here." action="reminder.new" label="New reminder" icon="reminders" />}
      </Panel>
      <Panel title="Purchase reminders">
        {open.length ? open.map(r => (
          <div className="row-card" key={r.id}>
            <div className="grow"><strong>{r.title}</strong><p>{dt(r.due)} IST<Overdue due={r.due} /></p></div>
            <div className="actions"><a className="small" href={'/api/admin/calendar/' + r.id}>Calendar</a> <Button action="reminder.done" id={r.id} cls="small">Done</Button> <Button action="reminder.remove" id={r.id} cls="text-button">Remove</Button></div>
          </div>
        )) : <Empty title="No upcoming reminders" text="Choose a date to be reminded about supplies." action="reminder.new" label="New reminder" icon="reminders" />}
      </Panel>
      <Panel title="Device notifications">
        <p className="muted">{alarmsOn ? 'Sound is enabled; keep Studio open for alarms.' : 'Use the bell above to enable sound on this device.'}</p>
        <p className="hint">For alerts while Studio is closed, add events to your calendar with notifications enabled.</p>
        <p className="muted">Replace calendar events after rescheduling; downloaded events do not sync.</p>
        <div className="actions"><Button action="alarm.test">Test alarm</Button><Button action="app.install">Install app</Button></div>
        <details className="versions"><summary>Installation help</summary>
          <p className="muted">If installation is unavailable, use your browser’s Add to Home Screen or Install app option.</p>
          <p className="muted">Internet is required to load and save records.</p></details>
      </Panel>
    </>
  );
}
