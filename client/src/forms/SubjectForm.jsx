import { useFeedback } from '../context/FeedbackContext.jsx';
import { useRemove, useSave, useSubjects } from '../lib/data.js';
import { useForm } from '../lib/useForm.js';
import { COLORS, Field, FormActions, FormMessage, Modal } from '../components/ui.jsx';

export default function SubjectForm({ subject, onClose }) {
  const used = useSubjects().items.map((item) => item.color);
  const save = useSave('subjects');
  const remove = useRemove('subjects');
  const { toast, confirm } = useFeedback();
  const form = useForm(
    {
      name: '',
      code: '',
      teacher: '',
      color: COLORS.find((color) => !used.includes(color)) ?? COLORS[0],
      ...subject,
      weeklyHours: (subject?.weeklyTargetMinutes ?? 180) / 60,
      targetGrade: subject?.targetGrade ?? '',
    },
    async ({ weeklyHours, ...values }) => {
      await save.mutateAsync({
        ...values,
        weeklyTargetMinutes: Math.round(Number(weeklyHours) * 60),
        targetGrade: values.targetGrade === '' ? null : Number(values.targetGrade),
      });
      toast(subject ? 'Subject saved.' : 'Subject added.');
      onClose();
    },
  );
  const { values, set, bind, errors } = form;

  const erase = async () => {
    const text = 'Its classes and exams are deleted too. Tasks, notes, flashcards and study time are kept, without a subject.';
    if (!(await confirm({ title: `Delete ${subject.name}?`, text, action: 'Delete subject' }))) return;
    await remove.mutateAsync(subject.id);
    onClose();
  };

  return (
    <Modal title={subject ? 'Edit subject' : 'Add a subject'} onClose={onClose}>
      <form onSubmit={form.submit} noValidate>
        <FormMessage>{form.message}</FormMessage>
        <Field label="Name" error={errors.name}>{(props) => <input {...props} {...bind('name')} data-autofocus={!subject || undefined} maxLength={80} placeholder="Physics" />}</Field>
        <div className="field-row">
          <Field label="Course code" error={errors.code}>{(props) => <input {...props} {...bind('code')} maxLength={20} placeholder="PHY 110" />}</Field>
          <Field label="Teacher" error={errors.teacher}>{(props) => <input {...props} {...bind('teacher')} maxLength={80} />}</Field>
        </div>
        <fieldset className="colors">
          <legend>Color</legend>
          {COLORS.map((color) => (
            <label key={color} style={{ '--subject': `var(--c-${color})` }}>
              <input type="radio" name="color" value={color} checked={values.color === color} onChange={() => set({ color })} aria-label={color} />
              <span />
            </label>
          ))}
        </fieldset>
        <div className="field-row">
          <Field label="Weekly study goal (hours)" error={errors.weeklyTargetMinutes}>{(props) => <input {...props} {...bind('weeklyHours')} type="number" min={0} max={100} step={0.5} />}</Field>
          <Field label="Target grade (%)" error={errors.targetGrade}>{(props) => <input {...props} {...bind('targetGrade')} type="number" min={0} max={100} placeholder="Optional" />}</Field>
        </div>
        <FormActions busy={form.busy} label={subject ? 'Save subject' : 'Add subject'} onCancel={onClose} onDelete={subject && erase} />
      </form>
    </Modal>
  );
}
