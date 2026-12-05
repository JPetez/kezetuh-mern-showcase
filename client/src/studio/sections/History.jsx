import { useStudio } from '../StudioContext.jsx';
import { Empty, Icon, Panel } from '../ui.jsx';
import { dt, plain } from '../format.js';

/* Change History: every saved change, newest first. */
export default function History() {
  const { state } = useStudio();
  return (
    <Panel title="Recent changes">
      {state.audit.length ? (
        <ol className="timeline">
          {state.audit.slice().reverse().map((entry, i) => (
            <li className="timeline-item" key={i}>
              <Icon name="history" />
              <div>
                <strong>{plain(entry.action)}</strong>
                <p>{entry.actor} · {plain(entry.detail)}</p>
                <p>{state.orders.find(o => o.id === entry.target)?.reference || entry.target}</p>
              </div>
              <time dateTime={entry.date}>{dt(entry.date)} IST</time>
            </li>
          ))}
        </ol>
      ) : <Empty title="No changes recorded" text="Saved changes appear here automatically." action="order.new" label="New order" icon="history" />}
    </Panel>
  );
}
