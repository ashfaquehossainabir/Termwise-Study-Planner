import { addDays } from './dates.js';

export const GRADES = ['again', 'hard', 'good', 'easy'];
const LONGEST = 365;

// Spaced repetition: each right answer pushes a card further away, and a miss brings it
// back today. ease is how fast the gap grows, and it adapts to how hard the card is.
export function gradeCard({ interval = 0, ease = 2.5 }, grade) {
  const steps = {
    again: [0, ease - 0.2],
    hard: [Math.max(1, interval * 1.2), ease - 0.15],
    good: [interval === 0 ? 1 : interval === 1 ? 3 : interval * ease, ease],
    easy: [interval === 0 ? 4 : interval * ease * 1.3, ease + 0.1],
  };
  const [days, nextEase] = steps[grade];
  return { interval: Math.min(LONGEST, Math.round(days)), ease: Math.min(3, Math.max(1.3, nextEase)) };
}

// Days until the card would return, for the label on each answer button.
export const previewCard = (card) => Object.fromEntries(GRADES.map((grade) => [grade, gradeCard(card, grade).interval]));

export function reviewCard(card, grade, today) {
  const next = gradeCard(card, grade);
  return { ...next, due: addDays(today, next.interval), reviews: card.reviews + 1, misses: card.misses + (grade === 'again' ? 1 : 0) };
}
