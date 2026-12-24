import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useDecks, useExams, useSubjects, useSummary, useTasks } from '../lib/data.js';
import { addDays, formatMinutes, relativeDay, startOfWeek, useNow } from '../lib/dates.js';
import { colorVar, Empty, PageHead, Ready, Ring } from '../components/ui.jsx';
import SubjectForm from '../forms/SubjectForm.jsx';

export default function Subjects() {
  const { user } = useAuth();
  const { today } = useNow();
  const weekStart = startOfWeek(today, user.settings.weekStartsOn);
  const subjects = useSubjects();
  const tasks = useTasks();
  const exams = useExams();
  const decks = useDecks(today);
  const summary = useSummary(weekStart, addDays(weekStart, 6), today);
  const [adding, setAdding] = useState(false);

  return (
    <>
      <PageHead title="Subjects" sub="Open one to see its tasks, notes, exams and flashcards">
        <button type="button" className="button primary in-new" onClick={() => setAdding(true)}><Plus size={18} /> Add subject</button>
      </PageHead>
      <Ready queries={[subjects, tasks, exams, decks, summary]}>
        {() => (subjects.items.length ? (
          <ul className="subject-grid">
            {subjects.items.map((subject) => {
              const goal = subject.weeklyTargetMinutes;
              const minutes = summary.data.totals.filter((row) => row.subject === subject.id).reduce((sum, row) => sum + row.minutes, 0);
              const exam = exams.items.find((item) => item.subject === subject.id && item.date >= today && item.score === null);
              const facts = [
                ['Open tasks', tasks.items.filter((task) => task.subject === subject.id && !task.done).length],
                ['Next exam', exam ? relativeDay(exam.date, today) : 'None'],
                ['Cards ready', decks.items.filter((deck) => deck.subject === subject.id).reduce((sum, deck) => sum + deck.ready, 0)],
              ];
              return (
                <li key={subject.id} style={colorVar(subject)}>
                  <Link to={`/subjects/${subject.id}`} className="card subject-card">
                    <header>
                      <span className="subject-letter" aria-hidden="true">{[...subject.name][0].toUpperCase()}</span>
                      <div><h2>{subject.name}</h2><p>{[subject.code, subject.teacher].filter(Boolean).join(', ') || 'No course details'}</p></div>
                    </header>
                    <div className="subject-goal">
                      <p><b>{formatMinutes(minutes)}</b>{goal > 0 && `of ${formatMinutes(goal)} `}this week</p>
                      {goal > 0 && <Ring value={minutes / goal} size={64} stroke={7} label={`${subject.name} weekly goal`}>{Math.round((minutes / goal) * 100)}%</Ring>}
                    </div>
                    <dl>{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <section className="card">
            <Empty icon={BookOpen} title="No subjects yet" action={<button type="button" className="button primary" onClick={() => setAdding(true)}><Plus size={18} /> Add subject</button>}>
              Subjects give your tasks, classes and study time a color and a weekly goal.
            </Empty>
          </section>
        ))}
      </Ready>
      {adding && <SubjectForm onClose={() => setAdding(false)} />}
    </>
  );
}
