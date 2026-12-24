import { useFeedback } from '../context/FeedbackContext.jsx';
import { useRemove, useSave, useSubjects } from '../lib/data.js';
import { useForm } from '../lib/useForm.js';
import { ChecklistEditor, Field, FormActions, FormMessage, Modal, SubjectSelect } from '../components/ui.jsx';

export const ESTIMATES = [15, 30, 45, 60, 90, 120, 150, 180, 240, 300, 360, 480, 600];
const describe = (minutes) => (minutes < 60 ? `${minutes} minutes` : `${minutes / 60} ${minutes === 60 ? 'hour' : 'hours'}`);

export const REPEATS = { none: 'Does not repeat', daily: 'Every day', weekdays: 'Weekdays', weekly: 'Every week', biweekly: 'Every 2 weeks', monthly: 'Every month' };

export default function TaskForm({ task, defaults, onClose }) {
  const subjects = useSubjects();
  const save = useSave('tasks');
  const remove = useRemove('tasks');
  const { toast, confirm } = useFeedback();
  const form = useForm(
    { subject: null, title: '', notes: '', due: '', priority: 'medium', estimateMinutes: 60, repeat: 'none', subtasks: [], ...defaults, ...task, ...(task && { due: task.due ?? '' }) },
    async (values) => {
      await save.mutateAsync({
        ...values,
        due: values.due || null,
        estimateMinutes: Number(values.estimateMinutes),
        subtasks: values.subtasks.filter((item) => item.title.trim()),
      });
      toast(task ? 'Task saved.' : 'Task added.');
      onClose();
    },
  );
  const { values, set, bind, errors } = form;
  const options = [...new Set([...ESTIMATES, Number(values.estimateMinutes)])].sort((a, b) => a - b);

  const erase = async () => {
    if (!(await confirm({ title: 'Delete this task?', text: 'Study blocks still planned for it are removed too. Time you already studied is kept.', action: 'Delete task' }))) return;
    await remove.mutateAsync(task.id);
    onClose();
  };

  return (
    <Modal title={task ? 'Edit task' : 'Add a task'} onClose={onClose}>
      <form onSubmit={form.submit} noValidate>
        <FormMessage>{form.message}</FormMessage>
        <Field label="Title" error={errors.title}>{(props) => <input {...props} {...bind('title')} data-autofocus={!task || undefined} maxLength={200} placeholder="Problem set 4" />}</Field>
        <div className="field-row">
          <Field label="Subject" error={errors.subject}>{(props) => <SubjectSelect {...props} subjects={subjects.items} value={values.subject} onChange={(subject) => set({ subject })} />}</Field>
          <Field label="Due date" error={errors.due}>{(props) => <input {...props} {...bind('due')} type="date" />}</Field>
        </div>
        <div className="field-row three">
          <Field label="Repeat" error={errors.repeat}>{(props) => <select {...props} {...bind('repeat')}>{Object.entries(REPEATS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>}</Field>
          <Field label="Priority" error={errors.priority}>
            {(props) => <select {...props} {...bind('priority')}><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select>}
          </Field>
          <Field label="Time needed" error={errors.estimateMinutes}>
            {(props) => <select {...props} {...bind('estimateMinutes')}>{options.map((minutes) => <option key={minutes} value={minutes}>{describe(minutes)}</option>)}</select>}
          </Field>
        </div>
        <ChecklistEditor label="Steps" placeholder="Add a step" items={values.subtasks} onChange={(subtasks) => set({ subtasks })} />
        <Field label="Notes" error={errors.notes}>{(props) => <textarea {...props} {...bind('notes')} rows={3} />}</Field>
        <FormActions busy={form.busy} label={task ? 'Save task' : 'Add task'} onCancel={onClose} onDelete={task && erase} />
      </form>
    </Modal>
  );
}
