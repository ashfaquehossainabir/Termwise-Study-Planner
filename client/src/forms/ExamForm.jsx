import { useFeedback } from '../context/FeedbackContext.jsx';
import { useRemove, useSave, useSubjects } from '../lib/data.js';
import { fromInput, toInput } from '../lib/dates.js';
import { useForm } from '../lib/useForm.js';
import { ChecklistEditor, Field, FormActions, FormMessage, Modal, SubjectSelect } from '../components/ui.jsx';

export const KINDS = { exam: 'Exam', quiz: 'Quiz', coursework: 'Coursework' };

export default function ExamForm({ exam, defaults, onClose }) {
  const subjects = useSubjects();
  const save = useSave('exams');
  const remove = useRemove('exams');
  const { toast, confirm } = useFeedback();
  const form = useForm(
    { subject: null, title: '', kind: 'exam', date: '', location: '', topics: [], ...defaults, ...exam, start: toInput(exam?.start ?? null), weight: exam?.weight || '', score: exam?.score ?? '' },
    async (values) => {
      await save.mutateAsync({
        ...values,
        subject: values.subject ?? '',
        start: fromInput(values.start),
        weight: Number(values.weight) || 0,
        score: values.score === '' ? null : Number(values.score),
        topics: values.topics.filter((item) => item.title.trim()),
      });
      toast(exam ? 'Saved.' : `${KINDS[values.kind]} added.`);
      onClose();
    },
  );
  const { values, set, bind, errors } = form;

  const erase = async () => {
    if (!(await confirm({ title: `Delete ${exam.title}?`, text: 'Its topics, score and planned revision are removed too.', action: 'Delete' }))) return;
    await remove.mutateAsync(exam.id);
    onClose();
  };

  return (
    <Modal title={exam ? 'Edit exam' : 'Add an exam'} onClose={onClose}>
      <form onSubmit={form.submit} noValidate>
        <FormMessage>{form.message}</FormMessage>
        <Field label="Title" error={errors.title}>{(props) => <input {...props} {...bind('title')} data-autofocus={!exam || undefined} maxLength={120} placeholder="Midterm" />}</Field>
        <div className="field-row">
          <Field label="Subject" error={errors.subject && 'Choose a subject.'} hint={subjects.items.length ? '' : 'Add a subject first, on the Subjects page.'}>{(props) => <SubjectSelect {...props} none="" subjects={subjects.items} value={values.subject} onChange={(subject) => set({ subject })} />}</Field>
          <Field label="Type" error={errors.kind}>{(props) => <select {...props} {...bind('kind')}>{Object.entries(KINDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>}</Field>
        </div>
        <div className="field-row three">
          <Field label="Date" error={errors.date}>{(props) => <input {...props} {...bind('date')} type="date" />}</Field>
          <Field label="Time" error={errors.start}>{(props) => <input {...props} {...bind('start')} type="time" />}</Field>
          <Field label="Place" error={errors.location}>{(props) => <input {...props} {...bind('location')} maxLength={120} placeholder="Hall B" />}</Field>
        </div>
        <ChecklistEditor label="Topics to revise" placeholder="Add a topic" items={values.topics} onChange={(topics) => set({ topics })} />
        <div className="field-row">
          <Field label="Share of final grade (%)" error={errors.weight}>{(props) => <input {...props} {...bind('weight')} type="number" min={0} max={100} placeholder="30" />}</Field>
          <Field label="Your score (%)" error={errors.score}>{(props) => <input {...props} {...bind('score')} type="number" min={0} max={100} step="any" placeholder="After results" />}</Field>
        </div>
        <FormActions busy={form.busy} label={exam ? 'Save' : 'Add exam'} onCancel={onClose} onDelete={exam && erase} />
      </form>
    </Modal>
  );
}
