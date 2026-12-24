import { useState } from 'react';
import { CalendarDays, GraduationCap, MapPin, Pencil, Plus } from 'lucide-react';
import { useFeedback } from '../context/FeedbackContext.jsx';
import { useExams, useSave, useSubjects } from '../lib/data.js';
import { daysBetween, formatDay, formatTime, useNow } from '../lib/dates.js';
import { gradeStatus } from '../lib/grades.js';
import { colorVar, Countdown, Empty, PageHead, Progress, Ready, SubjectTag, Tick } from '../components/ui.jsx';
import ExamForm, { KINDS } from '../forms/ExamForm.jsx';

export default function Exams() {
  const { today } = useNow();
  const exams = useExams();
  const subjects = useSubjects();
  const [dialog, setDialog] = useState(null);
  const upcoming = exams.items.filter((exam) => exam.date >= today && exam.score === null);
  const past = exams.items.filter((exam) => !upcoming.includes(exam)).reverse();
  const canAdd = subjects.items.length > 0;

  return (
    <>
      <PageHead title="Exams and grades" sub={canAdd || !subjects.data ? 'Countdowns, revision topics and results' : 'Add a subject first, then its exams.'}>
        <button type="button" className="button primary in-new" disabled={!canAdd} onClick={() => setDialog({})}><Plus size={18} /> Add exam</button>
      </PageHead>
      <Ready queries={[exams, subjects]}>
        {() => (
          <>
            {upcoming.length ? (
              <div className="exam-grid">{upcoming.map((exam) => <ExamCard key={exam.id} exam={exam} subject={subjects.byId.get(exam.subject)} today={today} onEdit={() => setDialog({ exam })} />)}</div>
            ) : (
              <section className="card"><Empty icon={GraduationCap} title="No exams coming up">Add an exam with its topics, and Plan my time will schedule the revision.</Empty></section>
            )}
            {canAdd && (
              <section className="card">
                <div className="card-head"><h2>Grades by subject</h2></div>
                <ul className="grades">
                  {subjects.items.map((subject) => {
                    const { current, weight, message, tone } = gradeStatus(subject, exams.items);
                    return (
                      <li key={subject.id} style={colorVar(subject)}>
                        <SubjectTag subject={subject} />
                        <b>{current === null ? 'No scores' : `${current.toFixed(1)}%`}{current !== null && <small>{weight}% graded</small>}</b>
                        <span className={tone}>{message}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
            {past.length > 0 && (
              <section className="card">
                <div className="card-head"><h2>Results</h2></div>
                <ul className="results">
                  {past.map((exam) => (
                    <li key={exam.id}>
                      <button type="button" onClick={() => setDialog({ exam })}>
                        <span><strong>{exam.title}</strong><SubjectTag subject={subjects.byId.get(exam.subject)} /></span>
                        <span className="muted">{formatDay(exam.date, { month: 'short', day: 'numeric' })}</span>
                        {exam.score === null ? <span className="add-score">Add score</span> : <b>{exam.score}%</b>}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </Ready>
      {dialog && <ExamForm exam={dialog.exam} onClose={() => setDialog(null)} />}
    </>
  );
}

function ExamCard({ exam, subject, today, onEdit }) {
  const save = useSave('exams');
  const { toast } = useFeedback();
  const days = daysBetween(today, exam.date);
  const topics = save.isPending ? save.variables.topics : exam.topics;
  const ready = topics.filter((topic) => topic.done).length;
  const tick = (id, done) =>
    save.mutate({ ...exam, topics: topics.map((topic) => (topic.id === id ? { ...topic, done } : topic)) }, { onError: (error) => toast(error.message, { error: true }) });

  return (
    <article className="card exam-card" style={colorVar(subject)}>
      <header>
        <Countdown days={days} size="big" />
        <div>
          <h2>{exam.title}</h2>
          <SubjectTag subject={subject} />
        </div>
        <button type="button" className="icon-button" aria-label={`Edit ${exam.title}`} onClick={onEdit}><Pencil size={17} /></button>
      </header>
      <p className="exam-facts">
        <span><CalendarDays size={15} /> {formatDay(exam.date)}{exam.start !== null && `, ${formatTime(exam.start)}`}</span>
        {exam.location && <span><MapPin size={15} /> {exam.location}</span>}
        <span>{KINDS[exam.kind]}{exam.weight > 0 && `, ${exam.weight}% of grade`}</span>
      </p>
      {topics.length > 0 ? (
        <>
          <div className="exam-ready"><span>{ready} of {topics.length} topics ready</span><Progress value={ready / topics.length} label={`${exam.title} revision`} /></div>
          <ul className="topics">
            {topics.map((topic) => (
              <li key={topic.id} className={topic.done ? 'done' : ''}><Tick size="small" checked={topic.done} label={`Ready: ${topic.title}`} onChange={(done) => tick(topic.id, done)} />{topic.title}</li>
            ))}
          </ul>
        </>
      ) : (
        <button type="button" className="button small" onClick={onEdit}><Plus size={15} /> Add topics to revise</button>
      )}
    </article>
  );
}
