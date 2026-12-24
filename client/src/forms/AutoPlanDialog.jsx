import { useEffect, useState } from 'react';
import { CalendarCheck, TriangleAlert } from 'lucide-react';
import { api } from '../lib/api.js';
import { useRefresh, useSubjects } from '../lib/data.js';
import { formatDay, formatMinutes, formatRange, relativeDay, useNow } from '../lib/dates.js';
import { useFeedback } from '../context/FeedbackContext.jsx';
import { colorVar, Empty, FormMessage, Modal, Segmented, Tick } from '../components/ui.jsx';

const SPANS = [{ value: 3, label: '3 days' }, { value: 7, label: '1 week' }, { value: 14, label: '2 weeks' }];

export default function AutoPlanDialog({ onClose, onApplied }) {
  const { today, minute } = useNow();
  const subjects = useSubjects();
  const refresh = useRefresh();
  const { toast } = useFeedback();
  const [span, setSpan] = useState(7);
  const [plan, setPlan] = useState(null);
  const [skipped, setSkipped] = useState(new Set());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    setPlan(null);
    setError('');
    setSkipped(new Set());
    api('/planner/suggest', { method: 'POST', body: { today, now: minute, days: span } })
      .then((result) => current && setPlan(result))
      .catch((problem) => current && setError(problem.message));
    return () => {
      current = false;
    };
    // The time is read once per request. A new minute must not replace the plan on screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [span, today]);

  const chosen = plan?.blocks.filter((_, index) => !skipped.has(index)) ?? [];
  const minutes = chosen.reduce((sum, block) => sum + block.end - block.start, 0);
  const toggle = (index) => {
    const next = new Set(skipped);
    if (!next.delete(index)) next.add(index);
    setSkipped(next);
  };
  const apply = async () => {
    setBusy(true);
    try {
      await api('/planner/apply', { method: 'POST', body: { blocks: chosen } });
      refresh();
      toast(`${chosen.length} study ${chosen.length === 1 ? 'block' : 'blocks'} added to your planner.`);
      onApplied?.(chosen[0].date);
      onClose();
    } catch (problem) {
      setError(problem.message);
      setBusy(false);
    }
  };

  return (
    <Modal title="Plan my study time" onClose={onClose}>
      <p className="muted">Fits open tasks and unrevised exam topics into your free time, nearest deadline first. Nothing is added until you approve it.</p>
      <Segmented label="How far ahead" options={SPANS} value={span} onChange={setSpan} />
      <FormMessage>{error}</FormMessage>
      {!plan && !error && <div className="skeletons" role="status" aria-label="Planning"><span /><span /></div>}
      {plan?.unplaced.length > 0 && (
        <div className="notice">
          <TriangleAlert size={18} />
          <div>
            <strong>Not everything fits before its deadline</strong>
            <ul>{plan.unplaced.map((item, index) => <li key={index}>{item.title}: {formatMinutes(item.minutes)} short, due {relativeDay(item.due, today)}</li>)}</ul>
            <p>You can raise your daily limit or study hours in Settings.</p>
          </div>
        </div>
      )}
      {plan && !plan.blocks.length && (
        <Empty icon={CalendarCheck} title={plan.unplaced.length ? 'No free time left' : 'Nothing left to plan'}>
          {plan.unplaced.length ? 'Your study hours in this period are already full.' : 'Every open task already has study time. Add a task or an exam topic to plan more.'}
        </Empty>
      )}
      {plan?.blocks.length > 0 && (
        <ul className="suggestions">
          {plan.blocks.map((block, index) => (
            <li key={index}>
              {block.date !== plan.blocks[index - 1]?.date && <h3>{relativeDay(block.date, today)} <span>{formatDay(block.date, { month: 'short', day: 'numeric' })}</span></h3>}
              <div className={`suggestion ${skipped.has(index) ? 'off' : ''}`} style={colorVar(subjects.byId.get(block.subject))}>
                <Tick checked={!skipped.has(index)} label={`Include ${block.title}`} onChange={() => toggle(index)} />
                <span className="suggestion-title">{block.title}</span>
                <span className="muted">{formatRange(block.start, block.end)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="modal-actions">
        <button type="button" className="button" onClick={onClose}>Cancel</button>
        <button type="button" className="button primary" disabled={!chosen.length || busy} onClick={apply}>
          {chosen.length ? `Add ${chosen.length} ${chosen.length === 1 ? 'block' : 'blocks'} (${formatMinutes(minutes)})` : 'Add blocks'}
        </button>
      </div>
    </Modal>
  );
}
