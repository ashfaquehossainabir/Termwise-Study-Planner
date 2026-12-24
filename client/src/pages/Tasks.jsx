import { useState } from 'react';
import { CircleCheckBig, Columns3, List, Plus, Search } from 'lucide-react';
import { useSave, useSubjects, useTasks } from '../lib/data.js';
import { addDays, useNow } from '../lib/dates.js';
import { useForm } from '../lib/useForm.js';
import { Empty, PageHead, Ready, Segmented, SubjectSelect } from '../components/ui.jsx';
import TaskRow from '../components/TaskRow.jsx';
import TaskForm from '../forms/TaskForm.jsx';

const RANK = { high: 0, medium: 1, low: 2 };

function groupTasks(tasks, today) {
  const week = addDays(today, 7);
  const groups = [
    ['Overdue', (task) => task.due && task.due < today],
    ['Today', (task) => task.due === today],
    ['Next 7 days', (task) => task.due && task.due <= week],
    ['Later', (task) => task.due],
    ['No due date', () => true],
  ].map(([title, test]) => ({ title, test, items: [] }));
  for (const task of tasks) groups.find((group) => group.test(task)).items.push(task);
  return groups.filter((group) => group.items.length);
}

function readLayout() {
  try {
    return localStorage.getItem('termwise-task-layout') ?? 'list';
  } catch {
    return 'list';
  }
}

export default function Tasks() {
  const { today } = useNow();
  const tasks = useTasks();
  const subjects = useSubjects();
  const [view, setView] = useState('open');
  const [subject, setSubject] = useState(null);
  const [layout, setLayout] = useState(readLayout);
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState(null);

  const matches = tasks.items.filter(
    (task) => (!subject || task.subject === subject) && `${task.title} ${task.notes}`.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const open = matches.filter((task) => !task.done).sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9') || RANK[a.priority] - RANK[b.priority]);
  const done = matches.filter((task) => task.done).sort((a, b) => (b.completedOn ?? '9').localeCompare(a.completedOn ?? '9'));
  const groups = view === 'open' ? groupTasks(open, today) : done.length ? [{ title: 'Finished', items: done }] : [];
  const board = layout === 'board' && view === 'open';
  const changeLayout = (value) => {
    setLayout(value);
    try {
      localStorage.setItem('termwise-task-layout', value);
    } catch {
      // Storage is blocked: the choice lasts for this visit.
    }
  };
  const filtered = Boolean(subject || search.trim());

  return (
    <>
      <PageHead title="Tasks" sub={tasks.data && `${tasks.items.filter((task) => !task.done).length} open`}>
        <button type="button" className="button primary in-new" onClick={() => setDialog({})}><Plus size={18} /> Add task</button>
      </PageHead>
      <Ready queries={[tasks, subjects]}>
        {() => (
          <>
            <QuickAdd subject={subject} />
            <div className="filters">
              <Segmented label="Show" value={view} onChange={setView} options={[{ value: 'open', label: 'Open' }, { value: 'done', label: 'Finished' }]} />
              <SubjectSelect aria-label="Filter by subject" none="All subjects" subjects={subjects.items} value={subject} onChange={setSubject} />
              <label className="search"><Search size={17} /><input type="search" placeholder="Search tasks" aria-label="Search tasks" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
              {view === 'open' && (
                <div className="layout-choice"><Segmented label="Layout" value={layout} onChange={changeLayout} options={[{ value: 'list', label: <><List size={17} /> List</> }, { value: 'board', label: <><Columns3 size={17} /> Board</> }]} /></div>
              )}
            </div>
            <div className={board ? 'board' : 'task-groups'}>
            {groups.map((group) => (
              <section key={group.title} className="card task-group">
                <h2 className={group.title === 'Overdue' ? 'late' : ''}>{group.title} <span>{group.items.length}</span></h2>
                <ul className="task-list">
                  {group.items.map((task) => <TaskRow key={task.id} task={task} subject={subjects.byId.get(task.subject)} today={today} onOpen={(item) => setDialog({ task: item })} />)}
                </ul>
              </section>
            ))}
            </div>
            {!groups.length && (
              <section className="card">
                {filtered ? <Empty icon={Search} title="No tasks match">Try another subject or search word.</Empty>
                  : view === 'open' ? <Empty icon={CircleCheckBig} title="No open tasks">Type a task above to add it.</Empty>
                    : <Empty icon={CircleCheckBig} title="Nothing finished yet">Tasks you tick off are kept here.</Empty>}
              </section>
            )}
          </>
        )}
      </Ready>
      {dialog && <TaskForm task={dialog.task} defaults={{ subject }} onClose={() => setDialog(null)} />}
    </>
  );
}

function QuickAdd({ subject }) {
  const save = useSave('tasks');
  const form = useForm({ title: '', due: '' }, async (values) => {
    await save.mutateAsync({ title: values.title, due: values.due || null, subject });
    form.set({ title: '', due: '' });
  });
  return (
    <>
      <form className="quick-add" onSubmit={form.submit} noValidate>
        <Plus size={20} />
        <input {...form.bind('title')} placeholder="Type a task and press Enter" aria-label="New task" maxLength={200} />
        <input {...form.bind('due')} type="date" aria-label="Due date" />
        <button className="button" disabled={form.busy || !form.values.title.trim()}>Add</button>
      </form>
      {(form.errors.title || form.errors.due || form.message) && <p className="form-message" role="alert">{form.errors.title || form.errors.due || form.message}</p>}
    </>
  );
}
