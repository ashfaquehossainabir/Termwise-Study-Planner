import { useState } from 'react';
import { Check, Pause, Play, Plus, RotateCcw, SkipForward, Timer, Trash2 } from 'lucide-react';
import { useFeedback } from '../context/FeedbackContext.jsx';
import { MODES, useCountdown, useTimer } from '../context/TimerContext.jsx';
import { useLogs, useRemove, useSubjects, useTasks } from '../lib/data.js';
import { formatMinutes, useNow } from '../lib/dates.js';
import { colorVar, Empty, Field, PageHead, Ready, Segmented, SubjectSelect, SubjectTag } from '../components/ui.jsx';
import LogForm from '../forms/LogForm.jsx';

const SOURCES = { timer: 'Timer', block: 'Study block', manual: 'Added by hand' };
const RADIUS = 140;
const LENGTH = 2 * Math.PI * RADIUS;

export default function Focus() {
  const { today } = useNow();
  const subjects = useSubjects();
  const tasks = useTasks();
  const logs = useLogs(today, today);
  const [adding, setAdding] = useState(false);
  return (
    <>
      <PageHead title="Focus" sub="Finished rounds are saved as study time">
        <button type="button" className="button" onClick={() => setAdding(true)}><Plus size={17} /> Add time by hand</button>
      </PageHead>
      <Ready queries={[subjects, tasks, logs]}>
        {() => (
          <div className="focus-page">
            <Clock subjects={subjects} tasks={tasks} />
            <TodayLog logs={logs.items} subjects={subjects} tasks={tasks} />
          </div>
        )}
      </Ready>
      {adding && <LogForm onClose={() => setAdding(false)} />}
    </>
  );
}

function Clock({ subjects, tasks }) {
  const { timer, rounds, started, start, pause, reset, setMode, setTarget, finishNow } = useTimer();
  const { minutes, seconds, progress } = useCountdown();
  const { confirm } = useFeedback();
  const focus = timer.mode === 'focus';
  const running = Boolean(timer.endsAt);
  const openTasks = tasks.items.filter((task) => !task.done || task.id === timer.task);

  const change = async (mode) => {
    if (mode === timer.mode) return;
    if (started && focus && !(await confirm({ title: 'Leave this focus round?', text: 'The time in this round will not be saved. Use Finish to save it.', action: 'Leave round' }))) return;
    setMode(mode);
  };
  const chooseTask = (id) => {
    const task = tasks.items.find((item) => item.id === id);
    setTarget(task ? { task: id, subject: task.subject, label: task.title } : { subject: timer.subject, label: subjects.byId.get(timer.subject)?.name ?? '' });
  };
  const chooseSubject = (id) => setTarget({ subject: id, label: subjects.byId.get(id)?.name ?? '' });

  return (
    <section className={`card clock ${focus ? '' : 'break'}`} style={colorVar(subjects.byId.get(timer.subject))}>
      <Segmented label="Timer stage" value={timer.mode} onChange={change} options={Object.entries(MODES).map(([value, label]) => ({ value, label }))} />
      <div className="dial">
        <svg viewBox="0 0 300 300" aria-hidden="true">
          <circle cx="150" cy="150" r={RADIUS} className="dial-track" />
          <circle cx="150" cy="150" r={RADIUS} className="dial-fill" strokeDasharray={LENGTH} strokeDashoffset={LENGTH * progress} />
        </svg>
        <div>
          <strong className="digits" role="timer">{minutes}<i>:</i>{seconds}</strong>
          <span>{focus ? `Round ${timer.round} of ${rounds}` : 'Step away from the desk'}</span>
        </div>
      </div>
      <div className="clock-actions">
        <button type="button" className="icon-button" aria-label="Start this stage again" title="Restart" onClick={reset} disabled={!started}><RotateCcw size={20} /></button>
        <button type="button" className="button primary large" onClick={running ? pause : start}>
          {running ? <><Pause size={20} /> Pause</> : <><Play size={20} /> {started ? 'Resume' : 'Start'}</>}
        </button>
        <button type="button" className="icon-button" aria-label={focus ? 'Finish now and save the time' : 'Skip break'} title={focus ? 'Finish and save' : 'Skip break'} onClick={finishNow} disabled={focus && !started}>
          {focus ? <Check size={20} /> : <SkipForward size={20} />}
        </button>
      </div>
      <div className="clock-target">
        <Field label="Task">
          {(props) => (
            <select {...props} value={timer.task ?? ''} onChange={(event) => chooseTask(event.target.value)}>
              <option value="">{timer.block && !timer.task ? timer.label : 'No task'}</option>
              {openTasks.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}
            </select>
          )}
        </Field>
        <Field label="Subject">{(props) => <SubjectSelect {...props} subjects={subjects.items} value={timer.subject} disabled={Boolean(timer.task)} onChange={chooseSubject} />}</Field>
      </div>
    </section>
  );
}

function TodayLog({ logs, subjects, tasks }) {
  const remove = useRemove('focus');
  const { confirm } = useFeedback();
  const total = logs.reduce((sum, log) => sum + log.minutes, 0);
  const erase = async (log) => {
    if (await confirm({ title: 'Delete this study time?', text: `${formatMinutes(log.minutes)} will be taken off your totals.`, action: 'Delete' })) remove.mutate(log.id);
  };
  return (
    <section className="card today-log">
      <div className="card-head"><h2>Studied today</h2><b>{formatMinutes(total)}</b></div>
      {logs.length ? (
        <ul>
          {logs.map((log) => (
            <li key={log.id}>
              <b>{formatMinutes(log.minutes)}</b>
              <span>
                {tasks.items.find((task) => task.id === log.task)?.title ?? subjects.byId.get(log.subject)?.name ?? 'Study'}
                <small>{log.task && <SubjectTag subject={subjects.byId.get(log.subject)} />}{SOURCES[log.source]}</small>
              </span>
              <button type="button" className="icon-button" aria-label="Delete this study time" onClick={() => erase(log)}><Trash2 size={16} /></button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty icon={Timer} title="Nothing logged yet">Start the timer, or tick off a study block.</Empty>
      )}
    </section>
  );
}
