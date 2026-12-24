import { useState } from 'react';
import { ChartColumn, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useSubjects, useSummary } from '../lib/data.js';
import { addDays, daysFrom, formatDay, formatMinutes, startOfWeek, useNow } from '../lib/dates.js';
import { colorVar, COLORS, Empty, PageHead, Progress, Ready, Segmented, SubjectTag } from '../components/ui.jsx';
import StudyChart from '../components/StudyChart.jsx';
import LogForm from '../forms/LogForm.jsx';

const RANGES = [{ value: 7, label: '7 days' }, { value: 30, label: '30 days' }, { value: 84, label: '12 weeks' }];
const NONE = 'none';

export default function Insights() {
  const { user } = useAuth();
  const { weekStartsOn } = user.settings;
  const { today } = useNow();
  const [range, setRange] = useState(7);
  const [adding, setAdding] = useState(false);
  const weekly = range === 84;
  const from = weekly ? addDays(startOfWeek(today, weekStartsOn), -77) : addDays(today, 1 - range);
  const subjects = useSubjects();
  const summary = useSummary(from, today, today);

  return (
    <>
      <PageHead title="Insights" sub="Where your study time goes">
        <Segmented label="Period" options={RANGES} value={range} onChange={setRange} />
        <button type="button" className="button" onClick={() => setAdding(true)}><Plus size={17} /> Add time</button>
      </PageHead>
      <Ready queries={[subjects, summary]}>
        {() => <Report {...{ from, today, weekly, weekStartsOn, subjects }} summary={summary.data} />}
      </Ready>
      {adding && <LogForm onClose={() => setAdding(false)} />}
    </>
  );
}

function Report({ from, today, weekly, weekStartsOn, subjects, summary }) {
  const { totals, streak, blocksPlanned, blocksDone, tasksCompleted } = summary;
  const total = totals.reduce((sum, row) => sum + row.minutes, 0);
  const days = Math.round((Date.parse(today) - Date.parse(from)) / 86_400_000) + 1;

  const starts = weekly ? Array.from({ length: 12 }, (_, index) => addDays(from, index * 7)) : daysFrom(from, days);
  const bars = starts.map((day) => ({
    key: day,
    label: formatDay(day, days <= 7 ? { weekday: 'short' } : { month: 'short', day: 'numeric' }),
    long: weekly ? `Week of ${formatDay(day, { month: 'short', day: 'numeric' })}` : formatDay(day),
    parts: new Map(),
  }));
  const barByDay = new Map(bars.map((bar) => [bar.key, bar]));
  const perSubject = new Map();
  for (const row of totals) {
    const id = row.subject ?? NONE;
    const { parts } = barByDay.get(weekly ? startOfWeek(row.date, weekStartsOn) : row.date) ?? {};
    parts?.set(id, (parts.get(id) ?? 0) + row.minutes);
    perSubject.set(id, (perSubject.get(id) ?? 0) + row.minutes);
  }
  // Fixed order by color, so a subject keeps its place whatever the numbers are.
  const series = [
    ...[...subjects.items].sort((a, b) => COLORS.indexOf(a.color) - COLORS.indexOf(b.color)).map((subject) => ({ id: subject.id, name: subject.name, subject })),
    { id: NONE, name: 'No subject' },
  ].filter(({ id }) => perSubject.has(id));
  const goals = subjects.items.map((subject) => ({ subject, minutes: perSubject.get(subject.id) ?? 0, goal: Math.round((subject.weeklyTargetMinutes * days) / 7) })).sort((a, b) => b.minutes - a.minutes);

  return (
    <div className="stack">
      <section className="card">
        <div className="facts">
          <p className="lead"><b>{formatMinutes(total)}</b> studied</p>
          <p><b>{formatMinutes(Math.round(total / days))}</b> a day on average</p>
          <p><b>{streak}</b> {streak === 1 ? 'day' : 'days'} in a row</p>
          <p><b>{tasksCompleted}</b> {tasksCompleted === 1 ? 'task' : 'tasks'} finished</p>
          {blocksPlanned > 0 && <p><b>{blocksDone} of {blocksPlanned}</b> study blocks done</p>}
        </div>
        {total ? <StudyChart bars={bars} series={series} /> : <Empty icon={ChartColumn} title="No study time in this period">Use the focus timer or tick off study blocks to fill this chart.</Empty>}
      </section>
      {goals.length > 0 && (
        <section className="card">
          <div className="card-head"><h2>Against your goals</h2><span className="muted">Weekly goals over this period</span></div>
          <ul className="goals">
            {goals.map(({ subject, minutes, goal }) => (
              <li key={subject.id} style={colorVar(subject)}>
                <SubjectTag subject={subject} />
                <Progress value={goal ? minutes / goal : 0} label={`${subject.name} against goal`} />
                <span><b>{formatMinutes(minutes)}</b>{goal > 0 && ` of ${formatMinutes(goal)}`}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
