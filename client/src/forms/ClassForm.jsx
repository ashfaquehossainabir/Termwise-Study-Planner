import { useState } from 'react';
import { api } from '../lib/api.js';
import { useFeedback } from '../context/FeedbackContext.jsx';
import { useRefresh, useRemove, useSave, useSubjects } from '../lib/data.js';
import { fromInput, toInput, WEEKDAYS } from '../lib/dates.js';
import { useForm } from '../lib/useForm.js';
import { Field, FormActions, FormMessage, Modal, SubjectSelect } from '../components/ui.jsx';

export default function ClassForm({ slot, defaults, onClose }) {
  const subjects = useSubjects();
  const save = useSave('classes');
  const remove = useRemove('classes');
  const refresh = useRefresh();
  const { toast } = useFeedback();
  const [days, setDays] = useState([slot?.weekday ?? defaults?.weekday ?? 1]);
  const form = useForm(
    { subject: null, location: '', ...defaults, ...slot, start: toInput(slot?.start ?? 540), end: toInput(slot?.end ?? 630) },
    async (values) => {
      const body = { ...values, subject: values.subject ?? '', start: fromInput(values.start), end: fromInput(values.end) };
      if (slot) await save.mutateAsync({ ...body, weekday: days[0] });
      else {
        if (!days.length) throw Object.assign(new Error('Pick at least one day.'), { fields: {} });
        // One request at a time, so a mistake is reported before anything is added.
        for (const weekday of days) await api('/classes', { method: 'POST', body: { ...body, weekday } });
        refresh();
      }
      toast(slot ? 'Class saved.' : 'Class added to every week.');
      onClose();
    },
  );
  const { values, set, bind, errors } = form;
  const pick = (weekday) => setDays(slot ? [weekday] : days.includes(weekday) ? days.filter((day) => day !== weekday) : [...days, weekday]);

  return (
    <Modal title={slot ? 'Edit weekly class' : 'Add a weekly class'} onClose={onClose}>
      <form onSubmit={form.submit} noValidate>
        <FormMessage>{form.message}</FormMessage>
        <Field label="Subject" error={errors.subject && 'Choose a subject.'} hint={subjects.items.length ? '' : 'Add a subject first, on the Subjects page.'}>
          {(props) => <SubjectSelect {...props} none="" subjects={subjects.items} value={values.subject} onChange={(subject) => set({ subject })} />}
        </Field>
        <DayPicker label={slot ? 'Day' : 'Days'} days={days} onPick={pick} />
        <div className="field-row three">
          <Field label="Starts" error={errors.start}>{(props) => <input {...props} {...bind('start')} type="time" step={300} />}</Field>
          <Field label="Ends" error={errors.end}>{(props) => <input {...props} {...bind('end')} type="time" step={300} />}</Field>
          <Field label="Room" error={errors.location}>{(props) => <input {...props} {...bind('location')} maxLength={80} placeholder="Room 204" />}</Field>
        </div>
        <FormActions busy={form.busy} label={slot ? 'Save class' : 'Add class'} onCancel={onClose} onDelete={slot && (async () => { await remove.mutateAsync(slot.id); onClose(); })} />
      </form>
    </Modal>
  );
}

export function DayPicker({ label, days, onPick }) {
  return (
    <fieldset className="day-picker">
      <legend>{label}</legend>
      {WEEKDAYS.map((name, weekday) => (
        <button key={name} type="button" aria-pressed={days.includes(weekday)} aria-label={name} onClick={() => onPick(weekday)}>{name.slice(0, 3)}</button>
      ))}
    </fieldset>
  );
}
