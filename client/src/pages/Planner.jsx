import { useState } from 'react';
import { CalendarArrowDown, ChevronLeft, ChevronRight, CircleCheckBig, GraduationCap, Plus, WandSparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useFeedback } from '../context/FeedbackContext.jsx';
import { useBlocks, useClasses, useExams, useSave, useSubjects, useTasks, useToggle } from '../lib/data.js';
import { addDays, daysFrom, formatDay, formatRange, formatTime, startOfWeek, useNow, weekdayOf } from '../lib/dates.js';
import { withLanes } from '../lib/lanes.js';
import { colorVar, PageHead, Ready, Segmented, Tick } from '../components/ui.jsx';
import MonthView from '../components/MonthView.jsx';
import BlockForm from '../forms/BlockForm.jsx';
import ClassForm from '../forms/ClassForm.jsx';
import ExamForm from '../forms/ExamForm.jsx';
import TaskForm from '../forms/TaskForm.jsx';
import AutoPlanDialog from '../forms/AutoPlanDialog.jsx';

const HOUR = 60; // Pixels per hour, so one minute is one pixel.
const SNAP = 15;

// The first day of the month before or after the one that holds this day.
const moveMonth = (day, count) => {
  const [year, month] = day.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1 + count, 1)).toISOString().slice(0, 10);
};

function readView() {
  try {
    return localStorage.getItem('termwise-planner-view') === 'month' ? 'month' : 'week';
  } catch {
    return 'week';
  }
}

export default function Planner() {
  const { user } = useAuth();
  const { today, minute } = useNow();
  const { weekStartsOn, dayStart, dayEnd } = user.settings;
  // Wide screens show the whole week. Small screens show only the chosen day.
  const [day, setDay] = useState(today);
  const [dialog, setDialog] = useState(null);
  const [view, setView] = useState(readView);
  const monthly = view === 'month';
  const changeView = (value) => {
    setView(value);
    try {
      localStorage.setItem('termwise-planner-view', value);
    } catch {
      // Storage is blocked: the choice lasts for this visit.
    }
  };
  const month = day.slice(0, 7);
  const monthDays = daysFrom(startOfWeek(`${month}-01`, weekStartsOn), 42);
  const weekStart = startOfWeek(day, weekStartsOn);
  const days = daysFrom(weekStart, 7);

  const subjects = useSubjects();
  const classes = useClasses();
  const exams = useExams();
  const tasks = useTasks();
  const blocks = useBlocks(monthly ? monthDays[0] : weekStart, monthly ? monthDays[41] : days[6]);

  const timed = (date) => [
    ...classes.items.filter((slot) => slot.weekday === weekdayOf(date)).map((slot) => ({ ...slot, type: 'class', title: subjects.byId.get(slot.subject)?.name ?? 'Class' })),
    ...exams.items.filter((exam) => exam.date === date && exam.start !== null).map((exam) => ({ ...exam, type: 'exam', end: Math.min(1440, exam.start + 60) })),
    ...blocks.items.filter((block) => block.date === date).map((block) => ({ ...block, type: 'block' })),
  ];
  const monthNotes = (date) => [
    ...exams.items.filter((exam) => exam.date === date).map((exam) => ({ ...exam, type: 'exam' })),
    ...tasks.items.filter((task) => task.due === date && !task.done).map((task) => ({ ...task, type: 'task' })),
  ];
  const untimed = (date) => [
    ...exams.items.filter((exam) => exam.date === date && exam.start === null).map((exam) => ({ ...exam, type: 'exam' })),
    ...tasks.items.filter((task) => task.due === date && !task.done).map((task) => ({ ...task, type: 'task' })),
  ];

  const week = days.map((date) => ({ date, items: timed(date), notes: untimed(date) }));
  const all = week.flatMap((column) => column.items);
  const first = Math.floor(Math.min(dayStart, ...all.map((item) => item.start)) / 60);
  const last = Math.ceil(Math.max(dayEnd, ...all.map((item) => item.end)) / 60);
  const hours = Array.from({ length: last - first }, (_, index) => first + index);
  const open = (item) => setDialog({ type: item.type, item });
  const addAt = (date, start) => setDialog({ type: 'block', defaults: { date, start, end: Math.min(1439, start + 60) } });
  const sameMonth = weekStart.slice(0, 7) === days[6].slice(0, 7);
  const step = (count) => setDay(monthly ? moveMonth(day, count) : addDays(day, 7 * count));
  const range = monthly ? formatDay(day, { month: 'long', year: 'numeric' }) : `${formatDay(weekStart, { month: 'short', day: 'numeric' })} – ${formatDay(days[6], sameMonth ? { day: 'numeric' } : { month: 'short', day: 'numeric' })}, ${days[6].slice(0, 4)}`;

  return (
    <>
      <PageHead title="Planner" sub={range}>
        <Segmented label="View" value={view} onChange={changeView} options={[{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} />
        <div className="week-nav">
          <button type="button" className="icon-button" aria-label={`Previous ${view}`} onClick={() => step(-1)}><ChevronLeft size={20} /></button>
          <button type="button" className="button" onClick={() => setDay(today)}>Today</button>
          <button type="button" className="icon-button" aria-label={`Next ${view}`} onClick={() => step(1)}><ChevronRight size={20} /></button>
        </div>
        <button type="button" className="button" onClick={() => setDialog({ type: 'plan' })}><WandSparkles size={17} /> Plan my time</button>
        <a className="icon-button outlined" href={`/api/calendar?today=${today}`} download aria-label="Download for your calendar app" title="Download for Google, Apple or Outlook calendar"><CalendarArrowDown size={18} /></a>
        <button type="button" className="button primary in-new" onClick={() => addAt(day, day === today ? Math.min(1380, Math.ceil((minute + 1) / 30) * 30) : dayStart)}><Plus size={18} /> Study block</button>
      </PageHead>

      <Ready queries={[subjects, classes, exams, tasks, blocks]}>
        {() => (monthly ? (
          <MonthView days={monthDays.map((date) => ({ date, notes: monthNotes(date), blocks: blocks.items.filter((block) => block.date === date).length }))} {...{ month, today, day, subjects }} onPick={(date) => { setDay(date); changeView('week'); }} onOpen={open} />
        ) : (
          <div className="calendar card">
            <div className="cal-head">
              <span className="cal-corner" />
              {week.map(({ date, items, notes }) => (
                <button key={date} type="button" aria-pressed={date === day} className={`cal-day ${date === today ? 'today' : ''} ${date === day ? 'selected' : ''}`} onClick={() => setDay(date)} aria-label={formatDay(date, { weekday: 'long', month: 'long', day: 'numeric' })}>
                  <span>{formatDay(date, { weekday: 'short' })}</span>
                  <b>{Number(date.slice(8))}</b>
                  <i className={items.length + notes.length ? 'has-items' : ''} />
                </button>
              ))}
            </div>
            {week.some((column) => column.notes.length > 0) && (
              <div className="cal-notes">
                <span className="cal-corner">Due</span>
                {week.map(({ date, notes }) => (
                  <div key={date} className={date === day ? 'selected' : ''}>
                    {notes.map((item) => (
                      <button key={item.id} type="button" className="cal-note" style={colorVar(subjects.byId.get(item.subject))} onClick={() => open(item)} title={item.title}>
                        {item.type === 'exam' ? <GraduationCap size={13} /> : <CircleCheckBig size={13} />}<span>{item.title}</span>
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            )}
            <div className="cal-body" style={{ height: hours.length * HOUR }}>
              <div className="cal-hours" aria-hidden="true">{hours.map((hour) => <span key={hour}>{formatTime(hour * 60)}</span>)}</div>
              {week.map(({ date, items }) => (
                <DayColumn key={date} {...{ date, items, first, last, subjects }} selected={date === day} now={date === today ? minute : null} onOpen={open} onAdd={addAt} />
              ))}
            </div>
          </div>
        ))}
      </Ready>

      {dialog?.type === 'block' && <BlockForm block={dialog.item && blocks.items.find((block) => block.id === dialog.item.id)} defaults={dialog.defaults} onClose={() => setDialog(null)} />}
      {dialog?.type === 'class' && <ClassForm slot={dialog.item && classes.items.find((slot) => slot.id === dialog.item.id)} defaults={dialog.defaults} onClose={() => setDialog(null)} />}
      {dialog?.type === 'exam' && <ExamForm exam={exams.items.find((exam) => exam.id === dialog.item.id)} onClose={() => setDialog(null)} />}
      {dialog?.type === 'task' && <TaskForm task={tasks.items.find((task) => task.id === dialog.item.id)} onClose={() => setDialog(null)} />}
      {dialog?.type === 'plan' && <AutoPlanDialog onClose={() => setDialog(null)} onApplied={setDay} />}
    </>
  );
}

function DayColumn({ date, items, first, last, subjects, selected, now, onOpen, onAdd }) {
  const toggle = useToggle('blocks');
  const save = useSave('blocks');
  const { toast } = useFeedback();
  const minuteAt = (event, offset = 0) => {
    const top = event.currentTarget.getBoundingClientRect().top;
    return first * 60 + ((event.clientY - top - offset) / HOUR) * 60;
  };

  const drop = (event) => {
    event.preventDefault();
    const data = event.dataTransfer.getData('application/x-termwise-block');
    if (!data) return;
    const { block, offset } = JSON.parse(data);
    const length = block.end - block.start;
    const start = Math.max(0, Math.min(1439 - length, Math.round(minuteAt(event, offset) / SNAP) * SNAP));
    if (start === block.start && date === block.date) return;
    save.mutate({ ...block, date, start, end: start + length }, { onError: (error) => toast(error.message, { error: true }) });
  };

  return (
    // A click on empty time is a shortcut for the "Study block" button, which keyboards can reach.
    <div
      className={`cal-column ${selected ? 'selected' : ''}`}
      onClick={(event) => event.target === event.currentTarget && onAdd(date, Math.floor(minuteAt(event) / 30) * 30)}
      onDragOver={(event) => event.dataTransfer.types.includes('application/x-termwise-block') && event.preventDefault()}
      onDrop={drop}
    >
      {now !== null && now >= first * 60 && now <= last * 60 && <span className="cal-now" style={{ top: ((now - first * 60) / 60) * HOUR }} />}
      {withLanes(items).map((item) => {
        const height = Math.max(24, ((item.end - item.start) / 60) * HOUR - 2);
        const subject = subjects.byId.get(item.subject);
        return (
          <div
            key={item.id}
            className={`cal-item ${item.type} ${item.done ? 'done' : ''} ${height < 40 ? 'short' : height < 70 ? 'compact' : ''}`}
            style={{ ...colorVar(subject), top: ((item.start - first * 60) / 60) * HOUR, height, left: `calc(${(item.lane / item.lanes) * 100}% + 2px)`, width: `calc(${100 / item.lanes}% - 4px)` }}
            draggable={item.type === 'block'}
            onDragStart={(event) => {
              const { type, lane, lanes, ...block } = item;
              const offset = event.clientY - event.currentTarget.getBoundingClientRect().top;
              event.dataTransfer.setData('application/x-termwise-block', JSON.stringify({ block, offset }));
              event.dataTransfer.effectAllowed = 'move';
            }}
          >
            <button type="button" className="cal-open" onClick={() => onOpen(item)}>
              <strong>{item.title}</strong>
              <span>{item.type === 'exam' ? `Exam, ${formatTime(item.start)}` : formatRange(item.start, item.end)}{item.location ? `, ${item.location}` : ''}</span>
            </button>
            {item.type === 'block' && <Tick size="small" checked={item.done} label={`Done: ${item.title}`} onChange={(done) => toggle.mutate({ id: item.id, done })} />}
          </div>
        );
      })}
    </div>
  );
}
