import express from 'express';
import { z } from 'zod';
import { checkLinks, crudRouter, findOwned } from '../lib/crud.js';
import { GRADES, reviewCard } from '../lib/review.js';
import { cardSchema, cardText, day, id } from '../lib/schemas.js';
import { Card } from '../models/planner.js';

const router = express.Router();

// The cards to review today, longest waiting first. Without a deck, from all decks.
router.get('/ready', async (req, res) => {
  const { today, deck } = z.object({ today: day, deck: id.optional() }).parse(req.query);
  res.json(await Card.find({ user: req.user._id, due: { $lte: today }, ...(deck && { deck }) }).sort({ due: 1, createdAt: 1 }).limit(200));
});

router.post('/bulk', async (req, res) => {
  const { deck, cards } = z.object({ deck: id, cards: z.array(cardText).min(1, 'Add at least one card.').max(200, 'Add up to 200 cards at a time.') }).parse(req.body);
  await checkLinks(req.user._id, { deck });
  await Card.insertMany(cards.map((card) => ({ ...card, deck, user: req.user._id })));
  res.status(201).json({ added: cards.length });
});

router.post('/:id/review', async (req, res) => {
  const card = await findOwned(Card, req);
  const { grade, today } = z.object({ grade: z.enum(GRADES), today: day }).parse(req.body);
  res.json(await card.set(reviewCard(card, grade, today)).save());
});

export default crudRouter(Card, cardSchema, {
  router,
  filter: (query) => ({ deck: z.object({ deck: id }).parse(query).deck }),
});
