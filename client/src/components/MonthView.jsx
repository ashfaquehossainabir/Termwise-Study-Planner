import { CircleCheckBig, GraduationCap } from 'lucide-react';
import { formatDay } from '../lib/dates.js';
import { colorVar } from './ui.jsx';

const SHOWN = 3;

// Six weeks of deadlines, exams and study blocks. days: [{ date, notes, blocks }]
export default function MonthView({ days, month, today, day, subjects, onPick, onOpen }) {
  return (
    <div className="month card">
      <div className="month-week" aria-hidden="true">{days.slice(0, 7).map(({ date }) => <span key={date}>{formatDay(date, { weekday: 'short' })}</span>)}</div>
      <div className="month-days">
        {days.map(({ date, notes, blocks }) => {
          const label = [formatDay(date, { weekday: 'long', month: 'long', day: 'numeric' }), notes.length && `${notes.length} due`, blocks && `${blocks} study ${blocks === 1 ? 'block' : 'blocks'}`].filter(Boolean).join(', ');
          return (
            <div key={date} className={`month-day ${date.startsWith(month) ? '' : 'outside'} ${date === today ? 'today' : ''} ${date === day ? 'selected' : ''}`}>
              <button type="button" className="month-pick" aria-label={label} aria-pressed={date === day} onClick={() => onPick(date)}><b>{Number(date.slice(8))}</b></button>
              <div className="month-items">
                {notes.slice(0, notes.length > SHOWN ? SHOWN - 1 : SHOWN).map((item) => (
                  <button key={item.id} type="button" className={`cal-note ${item.type}`} style={colorVar(subjects.byId.get(item.subject))} title={item.title} onClick={() => onOpen(item)}>
                    {item.type === 'exam' ? <GraduationCap size={13} /> : <CircleCheckBig size={13} />}<span>{item.title}</span>
                  </button>
                ))}
                {notes.length > SHOWN && <small>{notes.length - SHOWN + 1} more</small>}
                {blocks > 0 && <small>{blocks} study {blocks === 1 ? 'block' : 'blocks'}</small>}
              </div>
              <div className="month-dots" aria-hidden="true">{notes.slice(0, 3).map((item) => <i key={item.id} style={colorVar(subjects.byId.get(item.subject))} />)}{notes.length < 3 && blocks > 0 && <i className="block" />}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
