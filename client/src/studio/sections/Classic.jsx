import { Icon, Panel } from '../ui.jsx';

/* A section not yet moved to React: it opens in the current Studio, which uses the same records. */
export default function Classic({ view }) {
  return (
    <Panel title="Still in the current Studio">
      <div className="empty">
        <Icon name={view} />
        <h3>This section has not moved yet</h3>
        <p>It works as before in the current Studio, with the same records.</p>
        <a className="primary" href={'/admin#' + view}>Open In The Current Studio</a>
      </div>
    </Panel>
  );
}
