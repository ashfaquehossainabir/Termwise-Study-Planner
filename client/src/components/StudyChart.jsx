import { useState } from 'react';
import { formatMinutes } from '../lib/dates.js';
import { colorVar } from './ui.jsx';

// Stacked columns of study time. bars: [{ key, label, long, parts: Map(seriesId -> minutes) }]
export default function StudyChart({ bars, series }) {
  const [active, setActive] = useState(null);
  const totals = bars.map((bar) => [...bar.parts.values()].reduce((sum, minutes) => sum + minutes, 0));
  const step = [30, 60, 120, 180, 240, 300, 600, 1200].find((size) => Math.max(...totals) <= size * 4) ?? 2400;
  const top = Math.max(step, Math.ceil(Math.max(...totals) / step) * step);
  const ticks = Array.from({ length: top / step + 1 }, (_, index) => index * step);
  const every = Math.ceil(bars.length / 8);
  const shown = active === null ? null : bars[active];

  return (
    <div className="chart">
      <ul className="legend">{series.map(({ id, name, subject }) => <li key={id} style={colorVar(subject)}><i />{name}</li>)}</ul>
      <div className="plot" onMouseLeave={() => setActive(null)}>
        <div className="grid" aria-hidden="true">{ticks.map((tick) => <span key={tick} style={{ bottom: `${(tick / top) * 100}%` }}><b>{formatMinutes(tick)}</b></span>)}</div>
        <div className="bars">
          {bars.map((bar, index) => (
            <div key={bar.key} className={`bar ${active === index ? 'active' : ''}`} tabIndex={0} role="img" aria-label={`${bar.long}: ${formatMinutes(totals[index])}`} onMouseEnter={() => setActive(index)} onFocus={() => setActive(index)} onBlur={() => setActive(null)}>
              <div style={{ height: `${(totals[index] / top) * 100}%` }}>
                {series.filter(({ id }) => bar.parts.get(id)).map(({ id, subject }) => <span key={id} style={{ ...colorVar(subject), flexGrow: bar.parts.get(id) }} />)}
              </div>
              {(bars.length - 1 - index) % every === 0 && <small>{bar.label}</small>}
            </div>
          ))}
        </div>
        {shown && (
          <div className="tooltip" style={{ '--x': (active + 0.5) / bars.length }}>
            <p>{shown.long}<b>{formatMinutes(totals[active])}</b></p>
            {series.filter(({ id }) => shown.parts.get(id)).map(({ id, name, subject }) => <p key={id} style={colorVar(subject)}><span><i />{name}</span><b>{formatMinutes(shown.parts.get(id))}</b></p>)}
          </div>
        )}
      </div>
      <details className="chart-table">
        <summary>Show as a table</summary>
        <div>
          <table>
            <thead><tr><th scope="col">Date</th>{series.map(({ id, name }) => <th key={id} scope="col">{name}</th>)}<th scope="col">Total</th></tr></thead>
            <tbody>{bars.map((bar, index) => <tr key={bar.key}><th scope="row">{bar.long}</th>{series.map(({ id }) => <td key={id}>{formatMinutes(bar.parts.get(id) ?? 0)}</td>)}<td>{formatMinutes(totals[index])}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
