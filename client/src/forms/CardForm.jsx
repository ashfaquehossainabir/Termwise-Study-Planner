import { useState } from 'react';
import { api } from '../lib/api.js';
import { useRefresh, useRemove, useSave } from '../lib/data.js';
import { useFeedback } from '../context/FeedbackContext.jsx';
import { useForm } from '../lib/useForm.js';
import { Field, FormActions, FormMessage, Modal, Segmented } from '../components/ui.jsx';

// One card per line, with a tab or semicolon between the two sides. Tabs are what
// spreadsheets and other flashcard apps produce when copied.
function parseLines(text) {
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);
  return lines.map((line) => {
    const at = line.includes('\t') ? line.indexOf('\t') : line.indexOf(';');
    return at < 0 ? { front: line, back: '' } : { front: line.slice(0, at).trim(), back: line.slice(at + 1).trim() };
  });
}

export default function CardForm({ deck, card, onClose }) {
  const [many, setMany] = useState(false);
  const save = useSave('cards');
  const remove = useRemove('cards');
  const { toast } = useFeedback();
  const form = useForm({ front: '', back: '', ...card }, async ({ front, back }) => {
    await save.mutateAsync({ id: card?.id, deck, front, back });
    if (card) {
      toast('Card saved.');
      onClose();
      return;
    }
    // Stays open, because cards are usually written several at a time.
    toast('Card added.');
    form.set({ front: '', back: '' });
    document.querySelector('.card-front')?.focus();
  });
  return (
    <Modal title={card ? 'Edit card' : 'Add cards'} onClose={onClose}>
      {!card && <Segmented label="How to add cards" value={many} onChange={setMany} options={[{ value: false, label: 'One by one' }, { value: true, label: 'Paste a list' }]} />}
      {many ? <ManyCards deck={deck} onClose={onClose} /> : (
        <form onSubmit={form.submit} noValidate>
          <FormMessage>{form.message}</FormMessage>
          <Field label="Front" error={form.errors.front}>{(props) => <textarea {...props} {...form.bind('front')} className="card-front" data-autofocus rows={2} maxLength={500} placeholder="What is Newton’s second law?" />}</Field>
          <Field label="Back" error={form.errors.back}>{(props) => <textarea {...props} {...form.bind('back')} rows={3} maxLength={2000} placeholder="Force equals mass times acceleration." />}</Field>
          <FormActions busy={form.busy} label={card ? 'Save card' : 'Add card'} cancel={card ? 'Cancel' : 'Done'} onCancel={onClose} onDelete={card && (async () => { await remove.mutateAsync(card.id); onClose(); })} />
        </form>
      )}
    </Modal>
  );
}

function ManyCards({ deck, onClose }) {
  const refresh = useRefresh();
  const { toast } = useFeedback();
  const form = useForm({ text: '' }, async ({ text }) => {
    const cards = parseLines(text);
    const broken = cards.findIndex((card) => !card.front || !card.back);
    const problem = !cards.length ? 'Type or paste at least one card.' : broken >= 0 ? `Line ${broken + 1} has no answer. Put a semicolon between the two sides.` : '';
    if (problem) throw Object.assign(new Error(problem), { fields: { text: problem } });
    await api('/cards/bulk', { method: 'POST', body: { deck, cards } });
    await refresh();
    toast(`${cards.length} ${cards.length === 1 ? 'card' : 'cards'} added.`);
    onClose();
  });
  const count = parseLines(form.values.text).length;
  return (
    <form onSubmit={form.submit} noValidate>
      <FormMessage>{form.message}</FormMessage>
      <Field label="Cards" error={form.errors.text} hint="One card per line: question; answer. You can also paste two columns from a spreadsheet.">
        {(props) => <textarea {...props} {...form.bind('text')} rows={9} placeholder={'photosynthesis; how plants make food from light\nmitosis; one cell divides into two'} />}
      </Field>
      <FormActions busy={form.busy} label={count ? `Add ${count} ${count === 1 ? 'card' : 'cards'}` : 'Add cards'} onCancel={onClose} />
    </form>
  );
}
