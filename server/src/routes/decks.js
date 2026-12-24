import express from 'express';
import { z } from 'zod';
import { crudRouter } from '../lib/crud.js';
import { day, deckSchema } from '../lib/schemas.js';
import { Card, Deck } from '../models/planner.js';

const router = express.Router();

// Every deck with how many cards it holds, how many are ready today and how many are known.
router.get('/', async (req, res) => {
  const { today } = z.object({ today: day }).parse(req.query);
  const user = req.user._id;
  const count = (test) => ({ $sum: { $cond: [test, 1, 0] } });
  const [decks, counts] = await Promise.all([
    Deck.find({ user }).sort({ createdAt: 1 }),
    Card.aggregate([
      { $match: { user } },
      { $group: { _id: '$deck', cards: { $sum: 1 }, ready: count({ $lte: ['$due', today] }), known: count({ $gte: ['$interval', 7] }) } },
    ]),
  ]);
  const byDeck = new Map(counts.map(({ _id, ...rest }) => [String(_id), rest]));
  res.json(decks.map((deck) => ({ ...deck.toJSON(), ...(byDeck.get(deck.id) ?? { cards: 0, ready: 0, known: 0 }) })));
});

export default crudRouter(Deck, deckSchema, {
  router,
  async onDelete({ _id: deck, user }) {
    await Card.deleteMany({ user, deck });
  },
});
