import { useEffect, useRef, useState } from 'react';
import { PartyPopper } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api.js';
import { useRefresh } from '../lib/data.js';
import { useNow } from '../lib/dates.js';
import { useFeedback } from '../context/FeedbackContext.jsx';
import { Empty, Modal, Progress } from './ui.jsx';

const GRADES = [['again', 'Again'], ['hard', 'Hard'], ['good', 'Good'], ['easy', 'Easy']];
const gap = (days) => (days === 0 ? 'Today' : days === 1 ? '1 day' : days < 60 ? `${days} days` : `${Math.round(days / 30)} months`);

// Goes through the cards that are ready, or, with practice, through a whole deck without
// changing when its cards return.
export default function ReviewDialog({ deck, practice = false, onClose }) {
  const { today } = useNow();
  const { toast } = useFeedback();
  const refresh = useRefresh();
  const [day] = useState(today); // A review that runs past midnight keeps its day.
  const cards = useQuery({
    queryKey: ['review', deck?.id ?? 'all', practice, day],
    queryFn: () => api(practice ? `/cards?deck=${deck.id}` : `/cards/ready?today=${day}${deck ? `&deck=${deck.id}` : ''}`),
    staleTime: Infinity,
    gcTime: 0,
  });
  const [extra, setExtra] = useState([]); // Missed cards, shown again at the end.
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [right, setRight] = useState(0);
  const changed = useRef(false);
  const flipButton = useRef(null);

  const queue = [...(cards.data ?? []), ...extra];
  const card = queue[index];
  const total = queue.length;

  const latest = useRef(refresh);
  latest.current = refresh;
  useEffect(() => () => { if (changed.current) latest.current(); }, []);
  useEffect(() => { flipButton.current?.focus(); }, [index, cards.data]);

  const answer = (grade) => {
    if (!flipped || !card) return;
    const again = (item) => setExtra((items) => [...items, item]);
    // A missed card starts over, so its answer labels do too.
    if (grade === 'again') again({ ...card, next: { again: 0, hard: 1, good: 1, easy: 4 } });
    if (!practice) {
      changed.current = true;
      api(`/cards/${card.id}/review`, { method: 'POST', body: { grade, today: day } }).catch((error) => {
        if (grade !== 'again') again(card);
        toast(`That answer was not saved, so the card comes back at the end. ${error.message}`, { error: true });
      });
    }
    if (grade !== 'again') setRight((count) => count + 1);
    setFlipped(false);
    setIndex(index + 1);
  };
  const choices = practice ? [['again', 'Again'], ['good', 'Got it']] : GRADES;
  const onKeyDown = (event) => {
    const choice = choices[Number(event.key) - 1];
    if (choice && flipped) answer(choice[0]);
  };

  return (
    <Modal title={practice ? `Practice: ${deck.name}` : deck ? `Review: ${deck.name}` : 'Review flashcards'} size="review" onClose={onClose}>
      <div className="review" onKeyDown={onKeyDown}>
        {cards.isError && <Empty title="The cards could not load" action={<button type="button" className="button" onClick={() => cards.refetch()}>Try again</button>}>{cards.error.message}</Empty>}
        {cards.isPending && <div className="skeletons" role="status" aria-label="Loading"><span /><span /></div>}
        {cards.data && !card && (
          <Empty icon={PartyPopper} title={total ? 'All done for now' : 'No cards are ready'} action={<button type="button" className="button primary" onClick={onClose}>Close</button>}>
            {total ? `You knew ${right} of ${cards.data.length} ${cards.data.length === 1 ? 'card' : 'cards'}.${practice ? '' : ' Each one returns when it is time to see it again.'}` : 'Come back when a card is due, or practice a whole deck.'}
          </Empty>
        )}
        {card && (
          <>
            <div className="review-count"><span>Card {index + 1} of {total}</span><Progress value={index / total} label="Review progress" /></div>
            <button type="button" ref={flipButton} className={`flashcard ${flipped ? 'flipped' : ''}`} onClick={() => setFlipped(true)} aria-label={flipped ? undefined : `${card.front}. Show the answer`}>
              <span className="flashcard-front">{card.front}</span>
              {flipped && <span className="flashcard-back" role="status">{card.back}</span>}
            </button>
            {flipped ? (
              <div className={`grades-row ${practice ? 'two' : ''}`}>
                {choices.map(([grade, label], at) => (
                  <button key={grade} type="button" className={`grade ${grade}`} onClick={() => answer(grade)} title={`Key ${at + 1}`}>
                    <b>{label}</b>{!practice && <small>{gap(card.next[grade])}</small>}
                  </button>
                ))}
              </div>
            ) : (
              <button type="button" className="button primary wide" onClick={() => { setFlipped(true); flipButton.current.focus(); }}>Show answer</button>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
