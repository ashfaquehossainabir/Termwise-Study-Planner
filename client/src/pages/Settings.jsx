import { useState } from 'react';
import { BellRing, ChevronRight } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useFeedback } from '../context/FeedbackContext.jsx';
import { formatMinutes, fromInput, toInput } from '../lib/dates.js';
import { useForm } from '../lib/useForm.js';
import { Avatar, Field, FormMessage, PageHead, Segmented } from '../components/ui.jsx';
import { DayPicker } from '../forms/ClassForm.jsx';

const THEMES = [{ value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }];

const Section = ({ title, text, children }) => (
  <section className="card settings-section"><div><h2>{title}</h2><p>{text}</p></div><div>{children}</div></section>
);
const Save = ({ busy }) => <button className="button primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>;

export default function Settings() {
  const { user } = useAuth();
  const { openAccount } = useOutletContext();
  return (
    <>
      <PageHead title="Settings" sub="How Termwise plans, times and looks" />
      <div className="stack settings">
        <button type="button" className="card account-card" onClick={openAccount}>
          <Avatar user={user} size="medium" />
          <span><strong>{user.name}</strong><span>{user.email}</span><small>Name, photo, email, password and account</small></span>
          <ChevronRight size={20} />
        </button>
        <Appearance />
        <StudyTime />
        <TimerLengths />
        <ReminderSettings />
      </div>
    </>
  );
}

function Appearance() {
  const { user, update } = useAuth();
  const { toast } = useFeedback();
  const change = (theme) => update({ settings: { theme } }).catch((error) => toast(error.message, { error: true }));
  return (
    <Section title="Appearance" text="System follows your device.">
      <Segmented label="Appearance" options={THEMES} value={user.settings.theme} onChange={change} />
    </Section>
  );
}

function StudyTime() {
  const { user, update } = useAuth();
  const { toast } = useFeedback();
  const { settings } = user;
  const form = useForm(
    { goal: settings.weeklyGoalMinutes / 60, start: toInput(settings.dayStart), end: toInput(settings.dayEnd), max: settings.dailyMaxMinutes, days: settings.studyDays, first: settings.weekStartsOn },
    async (values) => {
      try {
        await update({
          settings: { weeklyGoalMinutes: Math.round(Number(values.goal) * 60), dayStart: fromInput(values.start), dayEnd: fromInput(values.end), dailyMaxMinutes: Number(values.max), studyDays: values.days, weekStartsOn: Number(values.first) },
        });
      } catch (error) {
        throw Object.assign(error, { fields: {} });
      }
      toast('Study time saved.');
    },
  );
  const { values, bind, set } = form;
  const pick = (day) => set({ days: values.days.includes(day) ? values.days.filter((item) => item !== day) : [...values.days, day] });
  const limits = [...new Set([60, 90, 120, 180, 240, 300, 360, 480, 600, settings.dailyMaxMinutes])].sort((a, b) => a - b);
  return (
    <Section title="Study time" text="Plan my time only uses these hours and days.">
      <form onSubmit={form.submit} noValidate>
        <FormMessage>{form.message}</FormMessage>
        <DayPicker label="Study days" days={values.days} onPick={pick} />
        <div className="field-row three">
          <Field label="From">{(props) => <input {...props} {...bind('start')} type="time" />}</Field>
          <Field label="Until">{(props) => <input {...props} {...bind('end')} type="time" />}</Field>
          <Field label="Most in one day">{(props) => <select {...props} {...bind('max')}>{limits.map((minutes) => <option key={minutes} value={minutes}>{formatMinutes(minutes)}</option>)}</select>}</Field>
        </div>
        <div className="field-row">
          <Field label="Weekly goal (hours)">{(props) => <input {...props} {...bind('goal')} type="number" min={0.5} max={100} step={0.5} />}</Field>
          <Field label="Week starts on">{(props) => <select {...props} {...bind('first')}><option value={6}>Saturday</option><option value={0}>Sunday</option><option value={1}>Monday</option></select>}</Field>
        </div>
        <Save busy={form.busy} />
      </form>
    </Section>
  );
}

function TimerLengths() {
  const { user, update } = useAuth();
  const { toast } = useFeedback();
  const { focusMinutes, shortBreakMinutes, longBreakMinutes, sound } = user.settings;
  const form = useForm({ focusMinutes, shortBreakMinutes, longBreakMinutes, sound }, async (values) => {
    try {
      await update({ settings: { focusMinutes: Number(values.focusMinutes), shortBreakMinutes: Number(values.shortBreakMinutes), longBreakMinutes: Number(values.longBreakMinutes), sound: values.sound } });
    } catch (error) {
      throw Object.assign(new Error(error.status === 400 ? 'Use 5 to 180 minutes for focus, 1 to 60 for a short break and 1 to 90 for a long break.' : error.message), { fields: {} });
    }
    toast('Timer saved.');
  });
  const { bind, values, set } = form;
  return (
    <Section title="Focus timer" text="A long break follows every fourth round.">
      <form onSubmit={form.submit} noValidate>
        <FormMessage>{form.message}</FormMessage>
        <div className="field-row three">
          <Field label="Focus (min)">{(props) => <input {...props} {...bind('focusMinutes')} type="number" min={5} max={180} />}</Field>
          <Field label="Short break (min)">{(props) => <input {...props} {...bind('shortBreakMinutes')} type="number" min={1} max={60} />}</Field>
          <Field label="Long break (min)">{(props) => <input {...props} {...bind('longBreakMinutes')} type="number" min={1} max={90} />}</Field>
        </div>
        <label className="check"><input type="checkbox" checked={values.sound} onChange={(event) => set({ sound: event.target.checked })} /> Play a sound when time is up</label>
        <Save busy={form.busy} />
      </form>
    </Section>
  );
}

const LEADS = [5, 10, 15, 30, 60];

function ReminderSettings() {
  const { user, update } = useAuth();
  const { toast } = useFeedback();
  const { reminders, reminderMinutes } = user.settings;
  const [permission, setPermission] = useState(() => window.Notification?.permission ?? 'unsupported');
  const save = (settings) => update({ settings }).catch((error) => toast(error.message, { error: true }));
  const allow = async () => setPermission(await Notification.requestPermission());
  return (
    <Section title="Reminders" text="A message before each class, exam and study block, while Termwise is open.">
      <label className="check"><input type="checkbox" checked={reminders} onChange={(event) => save({ reminders: event.target.checked })} /> Remind me before things start</label>
      {reminders && (
        <>
          <Field label="How early">{(props) => <select {...props} value={reminderMinutes} onChange={(event) => save({ reminderMinutes: Number(event.target.value) })}>{LEADS.map((minutes) => <option key={minutes} value={minutes}>{minutes} minutes before</option>)}</select>}</Field>
          {permission === 'default' && <button type="button" className="button" onClick={allow}><BellRing size={17} /> Allow notifications</button>}
          {permission === 'granted' && <p className="field-note">Browser notifications are on. They show while Termwise is open in another tab or window.</p>}
          {permission === 'denied' && <p className="field-note">Browser notifications are blocked for this site. Allow them in your browser’s site settings to see reminders outside this tab.</p>}
        </>
      )}
    </Section>
  );
}
