import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Logo } from '../components/ui.jsx';
import { useHomeMotion } from '../lib/useHomeMotion.js';

// Real screens of the app, in the visitor's theme. first: the picture seen before scrolling.
function Shot({ name, alt, first = false, sizes = '(max-width: 899px) 92vw, 640px' }) {
  const image = (theme) => (
    <img
      className={`only-${theme}`}
      src={`/home/${name}-${theme}-1440.webp`}
      srcSet={`/home/${name}-${theme}-720.webp 720w, /home/${name}-${theme}-1440.webp 1440w`}
      sizes={sizes}
      width={1440}
      height={900}
      alt={alt}
      loading={first && theme === 'light' ? 'eager' : 'lazy'}
      fetchPriority={first && theme === 'light' ? 'high' : undefined}
      decoding="async"
    />
  );
  return <div className="shot">{image('light')}{image('dark')}</div>;
}

const FEATURES = [
  {
    name: 'planner',
    title: 'Your timetable and study time on one calendar',
    text: 'Weekly classes repeat by themselves. Study blocks go around them, and you can drag one when plans change. Homework deadlines and exams sit above the day they are due.',
    alt: 'Weekly planner with classes, study blocks and deadlines from Monday to Sunday',
  },
  {
    name: 'exams',
    title: 'Exam revision split into topics',
    text: 'See how many days are left and which topics are ready. Add your results, and it works out the average you still need to reach your target grade.',
    alt: 'Exam cards with a countdown in days and a checklist of revision topics',
  },
  {
    name: 'flashcards',
    title: 'Flashcards that come back at the right time',
    text: 'Write cards or paste a whole list. Ones you know well return after days or weeks, and ones you miss return the same day, so a few minutes is enough.',
    alt: 'Flashcard decks for three subjects with the number of cards ready to review',
  },
  {
    name: 'subject',
    title: 'One page for each subject',
    text: 'Tasks, class notes, exams, flashcards and class times for a course sit together. Notes save while you type, and search finds them from anywhere.',
    alt: 'Physics page with tasks, notes, an exam countdown, flashcards and class times',
  },
  {
    name: 'insights',
    title: 'Study time you can see',
    text: 'The focus timer saves every round to its subject. Charts compare your hours with the goals you set, so a neglected subject shows up early.',
    alt: 'Bar chart of study time per day, colored by subject',
  },
];

const STEPS = [
  ['Add your classes', 'Enter each subject and its weekly times once.'],
  ['Add what is due', 'List homework, assignments and exam topics with a date and a rough length.'],
  ['Plan your time', 'It fits the work into your free hours, nearest deadline first. You approve the plan before anything is added.'],
];

const QUESTIONS = [
  ['Does it work on a phone?', 'Yes. It runs in the browser on phones, tablets, laptops and desktops, and your plan is the same on each one.'],
  ['How does it plan my study time?', 'It looks at your classes, your study hours and your daily limit, then places open tasks and unrevised exam topics in the gaps. If something will not fit before its deadline, it tells you.'],
  ['Can I use it for more than one course?', 'Yes. Each subject has its own color, weekly study goal, class times, exams and target grade.'],
  ['Can I see my plan in Google Calendar?', 'Yes. Download your classes, exams, study blocks and deadlines as a calendar file and open it in Google, Apple or Outlook calendar. Download it again after changes.'],
  ['Can I take my data with me?', 'Yes. You can download everything in one file or delete your account from your account settings.'],
];

export default function Landing() {
  useHomeMotion();
  return (
    <div className="landing">
      <a className="skip" href="#main">Skip to content</a>
      <header className="land-top">
        <Link to="/" aria-label="Termwise home page"><Logo /></Link>
        <nav aria-label="Main"><a href="#features">Features</a><a href="#how">How it works</a><a href="#questions">Questions</a></nav>
        <div><Link className="land-login" to="/login">Log in</Link><Link className="button primary" to="/signup">Sign up</Link></div>
      </header>

      <main id="main" tabIndex={-1}>
        <section className="land-hero">
          <div className="land-intro">
            <h1>The study planner that fits around your classes</h1>
            <div>
              <p>Add your timetable, homework and exams. Termwise finds the free hours in your week and plans the studying into them.</p>
              <Link className="button large" to="/signup">Plan my week <ArrowRight size={19} /></Link>
            </div>
          </div>
          <Shot name="today" first sizes="(max-width: 1240px) 90vw, 1120px" alt="Today page with the day’s classes, study blocks, deadlines and exam countdowns" />
        </section>

        <div id="features" className="land-features">
          {FEATURES.map(({ name, title, text, alt }) => (
            <section key={name}>
              <div><h2>{title}</h2><p>{text}</p></div>
              <Shot name={name} alt={alt} />
            </section>
          ))}
        </div>

        <section id="how" className="land-how">
          <h2>Set up in three steps</h2>
          <ol>{STEPS.map(([title, text], index) => <li key={title}><span aria-hidden="true">{index + 1}</span><h3>{title}</h3><p>{text}</p></li>)}</ol>
        </section>

        <section id="questions" className="land-questions">
          <h2>Questions students ask</h2>
          <div>{QUESTIONS.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
        </section>

        <section className="land-end">
          <h2>Start with this week</h2>
          <p>Add your classes now and see where the study time is.</p>
          <Link className="button large" to="/signup">Create your account</Link>
        </section>
      </main>

      <footer className="land-foot"><Logo /><nav aria-label="Account"><Link to="/login">Log in</Link><Link to="/signup">Sign up</Link><Link to="/forgot-password">Reset password</Link></nav></footer>
    </div>
  );
}
