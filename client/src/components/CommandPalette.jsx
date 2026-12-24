import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, CircleCheckBig, GraduationCap, Layers, NotebookPen, Search } from 'lucide-react';
import { useDecks, useExams, useNotes, useSubjects, useTasks } from '../lib/data.js';
import { relativeDay, useNow } from '../lib/dates.js';
import { Modal } from './ui.jsx';

// Search over pages, actions and everything the student has entered. Opens with Ctrl+K.
export default function CommandPalette({ pages, actions, onCreate, onOpen, onClose }) {
  const navigate = useNavigate();
  const { today } = useNow();
  const tasks = useTasks();
  const subjects = useSubjects();
  const exams = useExams();
  const notes = useNotes();
  const decks = useDecks(today);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  const results = useMemo(() => {
    const words = query.trim().toLowerCase();
    const subjectName = (id) => subjects.byId.get(id)?.name;
    const all = [
      ...actions.map((action) => ({ key: `new-${action.type}`, title: `New ${action.label.toLowerCase()}`, icon: action.icon, group: 'Create', run: () => onCreate(action.type) })),
      ...pages.map((page) => ({ key: page.to, title: page.label, icon: page.icon, group: 'Go to', run: () => navigate(page.to) })),
    ];
    if (!words) return all;
    all.unshift(
      ...tasks.items.map((task) => ({ key: task.id, title: task.title, note: [subjectName(task.subject), task.done ? 'Finished' : task.due && relativeDay(task.due, today)].filter(Boolean).join(', '), icon: CircleCheckBig, group: 'Tasks', run: () => onOpen({ type: 'task', item: task }) })),
      ...exams.items.map((exam) => ({ key: exam.id, title: exam.title, note: `${subjectName(exam.subject) ?? ''}, ${relativeDay(exam.date, today)}`, icon: GraduationCap, group: 'Exams', run: () => onOpen({ type: 'exam', item: exam }) })),
      ...subjects.items.map((subject) => ({ key: subject.id, title: subject.name, note: subject.code, icon: BookOpen, group: 'Subjects', run: () => navigate(`/subjects/${subject.id}`) })),
      ...notes.items.map((note) => ({ key: note.id, title: note.title || 'Untitled note', note: subjectName(note.subject), text: note.body, icon: NotebookPen, group: 'Notes', run: () => navigate(`/notes?note=${note.id}`) })),
      ...decks.items.map((deck) => ({ key: deck.id, title: deck.name, note: `${deck.cards} ${deck.cards === 1 ? 'card' : 'cards'}`, icon: Layers, group: 'Flashcards', run: () => navigate(`/flashcards/${deck.id}`) })),
    );
    return all.filter((item) => `${item.title} ${item.note ?? ''} ${item.text ?? ''}`.toLowerCase().includes(words)).slice(0, 12);
  }, [query, tasks.items, exams.items, subjects.items, subjects.byId, notes.items, decks.items, pages, actions, today, navigate, onCreate, onOpen]);

  const choose = (item) => {
    onClose();
    item.run();
  };
  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const next = (active + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % (results.length || 1);
      setActive(next);
      document.getElementById(`result-${next}`)?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter' && results[active]) {
      event.preventDefault();
      choose(results[active]);
    }
  };

  return (
    <Modal title="Search" size="palette" onClose={onClose}>
      <label className="palette-input">
        <Search size={20} />
        <input data-autofocus role="combobox" aria-expanded="true" aria-controls="results" aria-activedescendant={results.length ? `result-${active}` : undefined} aria-label="Search" placeholder="Search tasks, notes, exams and more" value={query} onKeyDown={onKeyDown} onChange={(event) => { setQuery(event.target.value); setActive(0); }} />
      </label>
      <ul id="results" role="listbox" aria-label="Results">
        {results.map((item, index) => (
          <li key={item.key} role="presentation">
            {item.group !== results[index - 1]?.group && <p className="palette-group">{item.group}</p>}
            <div id={`result-${index}`} role="option" aria-selected={index === active} className="palette-item" onMouseMove={() => setActive(index)} onClick={() => choose(item)}>
              <item.icon size={18} /><span>{item.title}</span>{item.note && <small>{item.note}</small>}
            </div>
          </li>
        ))}
        {!results.length && <li className="palette-none" role="presentation">Nothing matches “{query}”.</li>}
      </ul>
    </Modal>
  );
}
