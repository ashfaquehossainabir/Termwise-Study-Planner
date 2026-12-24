import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { dayOf } from '../lib/dates.js';
import { useRefresh } from '../lib/data.js';
import { useAuth } from './AuthContext.jsx';
import { useFeedback } from './FeedbackContext.jsx';

const TimerContext = createContext(null);
export const useTimer = () => useContext(TimerContext);

export const MODES = { focus: 'Focus', short: 'Short break', long: 'Long break' };
const ROUNDS = 4;
const NO_TARGET = { subject: null, task: null, block: null, label: '' };

// total and left are seconds. endsAt is a timestamp while the timer runs, otherwise null.
const fresh = (mode, minutes, rest) => ({ ...NO_TARGET, round: 1, ...rest, mode, total: minutes * 60, left: minutes * 60, endsAt: null });

let audio;
function unlockSound() {
  // Browsers only allow sound that starts from a click, so prepare it on Start.
  audio ??= window.AudioContext ? new AudioContext() : null;
  audio?.resume();
}
function chime() {
  if (!audio) return;
  [523, 659, 784].forEach((frequency, index) => {
    const start = audio.currentTime + index * 0.18;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.18, start);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.6);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + 0.6);
  });
}

export function TimerProvider({ children }) {
  const { user } = useAuth();
  const { toast } = useFeedback();
  const refresh = useRefresh();
  const { settings } = user;
  const key = `termwise-timer-${user.id}`;

  const lengths = useMemo(
    () => ({ focus: settings.focusMinutes, short: settings.shortBreakMinutes, long: settings.longBreakMinutes }),
    [settings.focusMinutes, settings.shortBreakMinutes, settings.longBreakMinutes],
  );
  const read = useCallback(() => {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  }, [key]);
  const [timer, setTimer] = useState(() => read() ?? fresh('focus', lengths.focus));
  const latest = useRef(timer);

  const write = useCallback((next) => {
    latest.current = next;
    setTimer(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Storage is blocked: the timer still works in this tab.
    }
  }, [key]);

  const log = useCallback(async (entry) => {
    try {
      await api('/focus', { method: 'POST', body: entry });
      refresh();
    } catch (error) {
      if (error.status === 400) {
        // The linked subject or task was deleted while the timer ran. Keep the time.
        if (entry.subject || entry.task || entry.block) return log({ date: entry.date, minutes: entry.minutes });
      }
      toast(`Your ${entry.minutes} minutes were not saved. ${error.message}`, { error: true, action: { label: 'Try again', run: () => log(entry) } });
    }
    return undefined;
  }, [refresh, toast]);

  // Moves to the next stage and saves the study time, if this stage was focus.
  const finish = useCallback((state, seconds, endedAt) => {
    const { mode, round, subject, task, block, label } = state;
    const target = { subject, task, block, label };
    if (mode === 'focus') {
      const next = round % ROUNDS === 0 ? 'long' : 'short';
      write(fresh(next, lengths[next], { ...target, round }));
      const minutes = Math.round(seconds / 60);
      if (minutes >= 1) {
        log({ subject, task, block, minutes, date: dayOf(endedAt) });
        toast(`${minutes} ${minutes === 1 ? 'minute' : 'minutes'} of focus saved. Time for a break.`);
      }
    } else {
      write(fresh('focus', lengths.focus, { ...target, round: mode === 'long' ? 1 : round + 1 }));
      toast('Break over. Ready for the next round?');
    }
  }, [lengths, log, toast, write]);

  useEffect(() => {
    if (!timer.endsAt) return undefined;
    const check = () => {
      if (Date.now() < timer.endsAt) return;
      // Another open tab may already have finished this stage.
      const stored = read();
      if (stored && stored.endsAt !== timer.endsAt) {
        latest.current = stored;
        setTimer(stored);
        return;
      }
      if (latest.current.endsAt !== timer.endsAt) return;
      if (settings.sound) chime();
      finish(timer, timer.total, new Date(timer.endsAt));
    };
    const timeout = setTimeout(check, Math.max(0, timer.endsAt - Date.now()) + 50);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener('visibilitychange', check);
    };
  }, [timer, finish, read, settings.sound]);

  useEffect(() => {
    const sync = (event) => {
      if (event.key !== key || !event.newValue) return;
      latest.current = JSON.parse(event.newValue);
      setTimer(latest.current);
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [key]);

  // New lengths from Settings apply unless a stage is already under way.
  useEffect(() => {
    const now = latest.current;
    const total = lengths[now.mode] * 60;
    if (!now.endsAt && now.left === now.total && now.total !== total) write({ ...now, total, left: total });
  }, [lengths, write]);

  const value = useMemo(() => {
    const secondsLeft = () => (timer.endsAt ? Math.max(0, (timer.endsAt - Date.now()) / 1000) : timer.left);
    const run = (state) => {
      unlockSound();
      write({ ...state, endsAt: Date.now() + state.left * 1000 });
    };
    return {
      timer,
      lengths,
      rounds: ROUNDS,
      secondsLeft,
      started: Boolean(timer.endsAt) || timer.left < timer.total,
      start: () => run(timer),
      pause: () => write({ ...timer, left: secondsLeft(), endsAt: null }),
      reset: () => write(fresh(timer.mode, lengths[timer.mode], { ...timer })),
      setMode: (mode) => write(fresh(mode, lengths[mode], { ...timer })),
      setTarget: (target) => write({ ...timer, ...NO_TARGET, ...target }),
      // Ends the stage now. Focus time so far is saved; a break is skipped.
      finishNow: () => finish(timer, timer.total - secondsLeft(), new Date()),
      startFor: (target) => run(fresh('focus', lengths.focus, { ...NO_TARGET, ...target })),
    };
  }, [timer, lengths, finish, write]);

  return <TimerContext value={value}>{children}</TimerContext>;
}

// Ticks only inside the component that shows the clock.
export function useCountdown() {
  const { timer, secondsLeft } = useTimer();
  const [, tick] = useState(0);
  useEffect(() => {
    if (!timer.endsAt) return undefined;
    const interval = setInterval(() => tick((count) => count + 1), 250);
    return () => clearInterval(interval);
  }, [timer.endsAt]);
  const seconds = Math.ceil(secondsLeft());
  return {
    minutes: String(Math.floor(seconds / 60)).padStart(2, '0'),
    seconds: String(seconds % 60).padStart(2, '0'),
    progress: 1 - secondsLeft() / timer.total,
  };
}
