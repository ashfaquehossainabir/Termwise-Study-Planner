# Termwise, a student study planner

Plan your week, track tasks and exams, study with a focus timer, and see where your time goes.
Built with React, Express, MongoDB and Node.js.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20.19 or newer (22 LTS works well) and a MongoDB database. Pick one:

- **MongoDB Community Server** installed on your computer. Nothing to configure.
- **Docker**: run `docker compose up -d` in this folder.
- **MongoDB Atlas** (free, online): copy your connection string into `MONGODB_URI` in `server/.env` after step 1.

Then, in this folder:

```bash
npm run setup   # 1. installs everything and creates server/.env
npm run seed    # 2. optional: adds a demo account with sample data
npm run dev     # 3. starts the app
```

Open http://localhost:5173. Demo login: `demo@example.com` / `studyhard1`.

## What it does

| Page | Features |
| --- | --- |
| Home page | Public page that introduces the planner to visitors and search engines. People who are logged in see Today instead |
| Account | Sign up, log in, stay logged in, forgot password. Click your name for the account popup: photo, name, email, password, log out other devices, download data, delete account |
| Everywhere | Search with Ctrl+K, a New button for adding anything, reminders under the bell, a running timer in the top bar, light and dark theme |
| Today | What to do now, today's schedule, work due this week, flashcards to review, weekly goal, study streak, exam countdowns |
| Planner | Week or month calendar, day view on tablets and phones, weekly classes, study blocks you can drag, deadlines, calendar file for Google, Apple or Outlook |
| Plan my time | Fits open tasks and exam topics into your free hours, nearest deadline first, and warns when work will not fit |
| Tasks | List or board view, quick add, repeating tasks, priorities, steps, time estimates, search and filters |
| Focus | Focus timer with breaks that keeps running between pages and after a reload, and logs study time |
| Flashcards | Decks per subject, spaced reviews, practice before an exam, paste a list to add many cards |
| Notes | Notes per subject that save while you type, with search and pinning |
| Subjects | A page per subject with its tasks, notes, exams, flashcards, class times and weekly goal |
| Exams | Countdowns, revision topics, scores, and the average you still need for your target grade |
| Insights | Study time per day and subject, compared with your goals |
| Settings | Study hours and days, timer lengths, reminders, light and dark theme |

Reminders show before classes, exams and study blocks while the app is open in a browser. They are not sent when it is closed.

## Password reset emails

Until you add an email account, reset links are printed in the terminal that runs `npm run dev`.
To send real emails, fill in the `SMTP_` values in `server/.env`.

## Put it online

1. Set these on your host: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET` (a long random text), `CLIENT_URL` (the public address), the `SMTP_` values, and `TRUST_PROXY=1` if the host puts a proxy in front, as Render and Railway do.
2. Build with `npm install --include=dev && npm run build`.
3. Start with `npm start`. Express serves both the API and the React app.

The site must use HTTPS in production, because the login cookie is only sent over a secure connection.

### Frontend on Vercel, backend on Render

1. Deploy the backend to Render with the steps above (root directory empty).
2. In `client/vercel.json`, replace `YOUR-RENDER-APP` with your Render service name, then push.
3. In Vercel, import the repository, set Root Directory to `client`, and add `SITE_URL` (your Vercel address).
4. In Render, set `CLIENT_URL` to the same Vercel address and redeploy.

Free Render services block SMTP ports 25, 465 and 587, so password reset emails need a provider that supports port 2525, or a paid instance.

## Search engines and link previews

Every page has its own title and description, all in `client/src/lib/seo.js`. Change the site name or any wording there.
`npm run build` writes them into the HTML, together with the full content of the public pages (home, sign up, log in).

- `CLIENT_URL` must be your real public address, such as `https://example.com`. The canonical links, sharing image, `robots.txt` and `sitemap.xml` use it.
- Pages behind the login are marked `noindex`, so they never appear in search results.
- After going live, add the site in Google Search Console and submit `https://your-address/sitemap.xml`.
- The image shown when someone shares a link is `client/public/social.jpg` (1200 by 630 pixels).
- `robots.txt` and `sitemap.xml` exist only in the production version (`npm start`), not in `npm run dev`.

## Project layout

```
client/src/
  pages/        one file per screen
  forms/        dialogs for adding and editing
  components/   shared interface parts
  context/      login, timer and messages
  lib/          API calls, dates, grade maths, page titles
  styles/       colors and layout
server/src/
  routes/       API endpoints
  models/       MongoDB collections
  middleware/   login check and errors
  lib/          validation, the planning engine and the public site
server/test/    API and planning tests
```

## Tests

`npm test` needs MongoDB running. It uses its own database, `termwise_test`, and erases it on every run.
To use another server, set `TEST_MONGODB_URI`.
