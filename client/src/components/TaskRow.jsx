import { CalendarClock, Flag, ListChecks, Repeat2, Timer } from 'lucide-react';
import { useToggle } from '../lib/data.js';
import { formatMinutes, relativeDay } from '../lib/dates.js';
import { REPEATS } from '../forms/TaskForm.jsx';
import { colorVar, SubjectTag, Tick } from './ui.jsx';

export default function TaskRow({ task, subject, today, onOpen }) {
  const toggle = useToggle('tasks');
  const steps = task.subtasks.length;
  const late = !task.done && task.due && task.due < today;
  return (
    <li className={`task-row ${task.done ? 'done' : ''}`} style={colorVar(subject)}>
      <Tick checked={task.done} label={`Done: ${task.title}`} onChange={(done) => toggle.mutate({ id: task.id, done, today })} />
      <button type="button" className="task-main" onClick={() => onOpen(task)}>
        <span className="task-title">{task.title}</span>
        <span className="task-meta">
          <SubjectTag subject={subject} />
          {task.priority === 'high' && !task.done && <span className="high"><Flag size={14} /> High</span>}
          {steps > 0 && <span><ListChecks size={14} /> {task.subtasks.filter((item) => item.done).length}/{steps}</span>}
          {task.repeat !== 'none' && <span><Repeat2 size={14} /> {REPEATS[task.repeat]}</span>}
          <span><Timer size={14} /> {formatMinutes(task.estimateMinutes)}</span>
        </span>
      </button>
      {task.due && <span className={`task-due ${late ? 'late' : ''}`}><CalendarClock size={14} /> {relativeDay(task.due, today)}</span>}
    </li>
  );
}
