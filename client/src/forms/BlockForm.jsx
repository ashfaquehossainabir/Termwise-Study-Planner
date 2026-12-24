import { Play } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useFeedback } from '../context/FeedbackContext.jsx';
import { useTimer } from '../context/TimerContext.jsx';
import { useRemove, useSave, useSubjects, useTasks } from '../lib/data.js';
import { fromInput, toInput } from '../lib/dates.js';
import { useForm } from '../lib/useForm.js';
import { Field, FormActions, FormMessage, Modal, SubjectSelect } from '../components/ui.jsx';

// The next half hour, for a block that starts soon.
export function nextSlot(date, minute) {
  const start = Math.min(22 * 60, Math.ceil((minute + 1) / 30) * 30);
  return { date, start, end: start + 60 };
}

export default function BlockForm({ block, defaults, onClose }) {
  const subjects = useSubjects();
  const tasks = useTasks();
  const save = useSave('blocks');
  const remove = useRemove('blocks');
  const navigate = useNavigate();
  const { startFor } = useTimer();
  const { toast } = useFeedback();
  const from = { subject: null, task: null, title: '', ...defaults, ...block };
  const form = useForm({ ...from, start: toInput(from.start), end: toInput(from.end) }, async (values) => {
    await save.mutateAsync({ ...values, start: fromInput(values.start), end: fromInput(values.end) });
    toast(block ? 'Study block saved.' : 'Study block added.');
    onClose();
  });
  const { values, set, bind, errors } = form;
  const openTasks = tasks.items.filter((task) => !task.done || task.id === values.task);

  const chooseTask = (id) => {
    const task = tasks.items.find((item) => item.id === id);
    set(task ? { task: id, title: task.title, subject: task.subject } : { task: null });
  };
  const moveStart = (event) => {
    // Keep the length when the start moves.
    const start = fromInput(event.target.value);
    const length = fromInput(values.end) - fromInput(values.start);
    set({ start: event.target.value, ...(start !== null && length > 0 && { end: toInput(start + length) }) });
  };

  return (
    <Modal title={block ? 'Edit study block' : 'Add a study block'} onClose={onClose}>
      <form onSubmit={form.submit} noValidate>
        <FormMessage>{form.message}</FormMessage>
        {openTasks.length > 0 && (
          <Field label="For a task" error={errors.task}>
            {(props) => (
              <select {...props} value={values.task ?? ''} onChange={(event) => chooseTask(event.target.value)}>
                <option value="">No task</option>
                {openTasks.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}
              </select>
            )}
          </Field>
        )}
        <Field label="Title" error={errors.title}>{(props) => <input {...props} {...bind('title')} data-autofocus={!block || undefined} maxLength={200} placeholder="Read chapter 3" />}</Field>
        <Field label="Subject" error={errors.subject}>{(props) => <SubjectSelect {...props} subjects={subjects.items} value={values.subject} onChange={(subject) => set({ subject })} />}</Field>
        <div className="field-row three">
          <Field label="Date" error={errors.date}>{(props) => <input {...props} {...bind('date')} type="date" />}</Field>
          <Field label="Starts" error={errors.start}>{(props) => <input {...props} value={values.start} onChange={moveStart} type="time" step={300} />}</Field>
          <Field label="Ends" error={errors.end}>{(props) => <input {...props} {...bind('end')} type="time" step={300} />}</Field>
        </div>
        {block && !block.done && (
          <button
            type="button"
            className="button wide"
            onClick={() => {
              startFor({ subject: block.subject, task: block.task, block: block.id, label: block.title });
              navigate('/focus');
            }}
          >
            <Play size={16} /> Start focus timer for this
          </button>
        )}
        <FormActions busy={form.busy} label={block ? 'Save block' : 'Add block'} onCancel={onClose} onDelete={block && (async () => { await remove.mutateAsync(block.id); onClose(); })} />
      </form>
    </Modal>
  );
}
