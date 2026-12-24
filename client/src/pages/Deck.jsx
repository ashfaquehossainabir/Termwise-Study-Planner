import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Layers, Pencil, Play, Plus, Repeat2, Search } from 'lucide-react';
import { useCards, useDecks, useSubjects } from '../lib/data.js';
import { relativeDay, useNow } from '../lib/dates.js';
import { BackLink, colorVar, Empty, PageHead, Ready, SubjectTag } from '../components/ui.jsx';
import ReviewDialog from '../components/ReviewDialog.jsx';
import DeckForm from '../forms/DeckForm.jsx';
import CardForm from '../forms/CardForm.jsx';

export default function Deck() {
  const { id } = useParams();
  const { today } = useNow();
  const decks = useDecks(today);
  const cards = useCards(id);
  const subjects = useSubjects();
  const [dialog, setDialog] = useState(null);
  const [search, setSearch] = useState('');
  const deck = decks.items.find((item) => item.id === id);
  const subject = subjects.byId.get(deck?.subject);
  const words = search.trim().toLowerCase();
  const shown = cards.items.filter((card) => `${card.front} ${card.back}`.toLowerCase().includes(words));
  const close = () => setDialog(null);

  return (
    <>
      <BackLink to="/flashcards">All decks</BackLink>
      <PageHead title={deck?.name ?? 'Flashcards'} sub={deck && <SubjectTag subject={subject} />}>
        {deck && (
          <>
            <button type="button" className="icon-button outlined" aria-label="Edit deck" title="Edit deck" onClick={() => setDialog({ type: 'deck' })}><Pencil size={17} /></button>
            <button type="button" className="button" onClick={() => setDialog({ type: 'card' })}><Plus size={18} /> Add cards</button>
            {deck.ready > 0 ? <button type="button" className="button primary" onClick={() => setDialog({ type: 'review' })}><Play size={17} /> Review {deck.ready}</button>
              : deck.cards > 0 && <button type="button" className="button primary" onClick={() => setDialog({ type: 'review', practice: true })}><Repeat2 size={17} /> Practice all</button>}
          </>
        )}
      </PageHead>
      <Ready queries={[decks, cards, subjects]}>
        {() => (!deck ? (
          <section className="card"><Empty title="This deck no longer exists" action={<Link className="button primary" to="/flashcards">See all decks</Link>} /></section>
        ) : (
          <section className="card" style={colorVar(subject)}>
            {cards.items.length > 0 && (
              <div className="list-tools">
                <label className="search"><Search size={17} /><input type="search" placeholder="Search cards" aria-label="Search cards" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
                {deck.ready > 0 && <button type="button" className="text-button" onClick={() => setDialog({ type: 'review', practice: true })}>Practice all {deck.cards}</button>}
              </div>
            )}
            {shown.length > 0 && (
              <ul className="cards">
                {shown.map((card) => (
                  <li key={card.id}>
                    <button type="button" onClick={() => setDialog({ type: 'card', card })}>
                      <strong>{card.front}</strong>
                      <span>{card.back}</span>
                      <small className={card.due <= today ? 'ready' : ''}>{!card.reviews ? 'New' : card.due <= today ? 'Ready' : relativeDay(card.due, today)}</small>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {!shown.length && (cards.items.length ? <Empty icon={Search} title="No cards match">Try another word.</Empty> : (
              <Empty icon={Layers} title="This deck is empty" action={<button type="button" className="button primary" onClick={() => setDialog({ type: 'card' })}><Plus size={18} /> Add cards</button>}>Write cards one by one, or paste a whole list.</Empty>
            ))}
          </section>
        ))}
      </Ready>
      {dialog?.type === 'deck' && <DeckForm deck={deck} onClose={close} />}
      {dialog?.type === 'card' && <CardForm deck={id} card={dialog.card} onClose={close} />}
      {dialog?.type === 'review' && <ReviewDialog deck={deck} practice={dialog.practice} onClose={close} />}
    </>
  );
}
