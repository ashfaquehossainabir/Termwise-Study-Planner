import { useFeedback } from '../context/FeedbackContext.jsx';
import { useSave, useSubjects } from '../lib/data.js';
import { useNow } from '../lib/dates.js';
import { useForm } from '../lib/useForm.js';
import { Field, FormActions, FormMessage, Modal, SubjectSelect } from '../components/ui.jsx';

export default function LogForm({ onClose }) {
  const { today } = useNow();
  const subjects = useSubjects();
  const save = useSave('focus');
  const { toast } = useFeedback();
  const form = useForm({ subject: null, date: today, minutes: 60 }, async (values) => {
    if (values.date > today) throw Object.assign(new Error('Choose today or an earlier day.'), { fields: { date: 'Choose today or an earlier day.' } });
    await save.mutateAsync({ ...values, minutes: Number(values.minutes), source: 'manual' });
    toast('Study time added.');
    onClose();
  });
  const { values, set, bind, errors } = form;
  return (
    <Modal title="Add study time" size="small" onClose={onClose}>
      <form onSubmit={form.submit} noValidate>
        <FormMessage>{form.message}</FormMessage>
        <Field label="Subject" error={errors.subject}>{(props) => <SubjectSelect {...props} subjects={subjects.items} value={values.subject} onChange={(subject) => set({ subject })} />}</Field>
        <div className="field-row">
          <Field label="Date" error={errors.date}>{(props) => <input {...props} {...bind('date')} type="date" max={today} />}</Field>
          <Field label="Minutes" error={errors.minutes}>{(props) => <input {...props} {...bind('minutes')} type="number" min={1} max={720} />}</Field>
        </div>
        <FormActions busy={form.busy} label="Add time" onCancel={onClose} />
      </form>
    </Modal>
  );
}
