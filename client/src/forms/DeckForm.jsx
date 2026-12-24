import { useNavigate } from 'react-router-dom';
import { useFeedback } from '../context/FeedbackContext.jsx';
import { useRemove, useSave, useSubjects } from '../lib/data.js';
import { useForm } from '../lib/useForm.js';
import { Field, FormActions, FormMessage, Modal, SubjectSelect } from '../components/ui.jsx';

export default function DeckForm({ deck, defaults, onClose }) {
  const subjects = useSubjects();
  const save = useSave('decks');
  const remove = useRemove('decks');
  const navigate = useNavigate();
  const { toast, confirm } = useFeedback();
  const form = useForm({ name: '', subject: null, ...defaults, ...deck }, async (values) => {
    const saved = await save.mutateAsync({ id: deck?.id, name: values.name, subject: values.subject });
    toast(deck ? 'Deck saved.' : 'Deck added. Now add its cards.');
    onClose();
    if (!deck) navigate(`/flashcards/${saved.id}`);
  });
  const { values, set, bind, errors } = form;
  const erase = async () => {
    if (!(await confirm({ title: `Delete ${deck.name}?`, text: 'Its cards and their review history are deleted too.', action: 'Delete deck' }))) return;
    await remove.mutateAsync(deck.id);
    onClose();
    navigate('/flashcards');
  };
  return (
    <Modal title={deck ? 'Edit deck' : 'Add a flashcard deck'} size="small" onClose={onClose}>
      <form onSubmit={form.submit} noValidate>
        <FormMessage>{form.message}</FormMessage>
        <Field label="Name" error={errors.name}>{(props) => <input {...props} {...bind('name')} data-autofocus maxLength={80} placeholder="Physics formulas" />}</Field>
        <Field label="Subject" error={errors.subject}>{(props) => <SubjectSelect {...props} subjects={subjects.items} value={values.subject} onChange={(subject) => set({ subject })} />}</Field>
        <FormActions busy={form.busy} label={deck ? 'Save deck' : 'Add deck'} onCancel={onClose} onDelete={deck && erase} />
      </form>
    </Modal>
  );
}
