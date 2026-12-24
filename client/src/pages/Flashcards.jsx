import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Layers, Play, Plus } from 'lucide-react';
import { useDecks, useSubjects } from '../lib/data.js';
import { useNow } from '../lib/dates.js';
import { colorVar, Empty, PageHead, Progress, Ready, SubjectTag } from '../components/ui.jsx';
import ReviewDialog from '../components/ReviewDialog.jsx';
import DeckForm from '../forms/DeckForm.jsx';

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

export default function Flashcards() {
  const { today } = useNow();
  const decks = useDecks(today);
  const subjects = useSubjects();
  const [dialog, setDialog] = useState(null); // 'deck' or 'review'
  const ready = decks.items.reduce((sum, deck) => sum + deck.ready, 0);
  const waiting = decks.items.filter((deck) => deck.ready > 0).length;
  const add = <button type="button" className="button primary in-new" onClick={() => setDialog('deck')}><Plus size={18} /> Add deck</button>;

  return (
    <>
      <PageHead title="Flashcards" sub="Short reviews, spaced out so you remember">{add}</PageHead>
      <Ready queries={[decks, subjects]}>
        {() => (decks.items.length ? (
          <>
            <section className="review-banner">
              <div>
                <strong>{ready ? `${plural(ready, 'card')} to review today` : 'You are up to date'}</strong>
                <p>{ready ? `From ${plural(waiting, 'deck')}. Cards you know well return later, and missed ones return today.` : 'New reviews appear here when cards are due.'}</p>
              </div>
              {ready > 0 && <button type="button" className="button large" onClick={() => setDialog('review')}><Play size={19} /> Review all</button>}
            </section>
            <ul className="deck-grid">
              {decks.items.map((deck) => (
                <li key={deck.id} style={colorVar(subjects.byId.get(deck.subject))}>
                  <Link to={`/flashcards/${deck.id}`} className="deck">
                    <h2>{deck.name}</h2>
                    <SubjectTag subject={subjects.byId.get(deck.subject)} />
                    <span className="deck-foot">
                      <span>{plural(deck.cards, 'card')}</span>
                      {deck.ready > 0 && <b>{deck.ready} ready</b>}
                    </span>
                    <Progress value={deck.cards ? deck.known / deck.cards : 0} label={`${deck.name}: ${deck.known} of ${deck.cards} known`} />
                    <small>{deck.known} known well</small>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <section className="card">
            <Empty icon={Layers} title="No flashcards yet" action={<button type="button" className="button primary" onClick={() => setDialog('deck')}><Plus size={18} /> Add deck</button>}>
              Make a deck for terms, formulas or dates. You will be asked about each card just before you would forget it.
            </Empty>
          </section>
        ))}
      </Ready>
      {dialog === 'deck' && <DeckForm onClose={() => setDialog(null)} />}
      {dialog === 'review' && <ReviewDialog onClose={() => setDialog(null)} />}
    </>
  );
}
