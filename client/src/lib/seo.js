// Everything search engines and link previews read, for every page. To rename the site or
// reword a title, change it here. The build writes these into each page's HTML.
export const SITE = {
  name: 'Termwise',
  image: '/social.jpg',
  imageAlt: 'Termwise, the student study planner, with a week of classes and study blocks',
};

const HOME = 'Plan classes, homework and exam revision in one weekly study planner, with flashcards, notes, a focus timer and exam countdowns for students.';

// index: true lets search engines list the page. Pages behind the login are never listed.
export const PAGES = {
  '/': { title: 'Student Study Planner for Classes and Exams', description: HOME, index: true },
  '/signup': { title: 'Create Your Study Planner Account', description: 'Create a Termwise account, add your subjects, classes and deadlines, and get a study plan that fits your free hours.', index: true },
  '/login': { title: 'Log In to Your Study Planner', description: 'Log in to Termwise to see today’s classes, study blocks, deadlines and exam countdowns on any device.', index: true },
  '/forgot-password': { title: 'Reset Your Password', description: 'Get a link by email to choose a new Termwise password.' },
  '/reset-password': { title: 'Choose a New Password', description: 'Choose a new password for your Termwise account.' },
  '/planner': { title: 'Planner', description: 'Your week of classes, study blocks, deadlines and exams.' },
  '/tasks': { title: 'Tasks', description: 'Homework and assignments, sorted by due date.' },
  '/focus': { title: 'Focus Timer', description: 'Study in timed rounds that are saved as study time.' },
  '/subjects': { title: 'Subjects', description: 'Your subjects, weekly study goals and class times.' },
  '/subjects/:id': { title: 'Subject', description: 'Tasks, notes, exams, flashcards and class times for one subject.' },
  '/flashcards': { title: 'Flashcards', description: 'Flashcard decks with reviews spaced out over time.' },
  '/flashcards/:id': { title: 'Flashcard Deck', description: 'The cards in one deck.' },
  '/notes': { title: 'Notes', description: 'Class notes, sorted by subject.' },
  '/exams': { title: 'Exams and Grades', description: 'Exam countdowns, revision topics and results.' },
  '/insights': { title: 'Insights', description: 'Your study time by day and subject, compared with your goals.' },
  '/settings': { title: 'Settings', description: 'Study hours, timer lengths and appearance.' },
};
// The address / shows this page to people who are logged in.
export const TODAY = { title: 'Today', description: 'Today’s schedule, deadlines and study goal.' };
export const NOT_FOUND = { title: 'Page Not Found', description: 'There is no page at this address.' };

export function pageFor(path, signedIn = false) {
  const clean = path.replace(/(.)\/+$/, '$1').replace(/^(\/[a-z]+)\/[a-f\d]{24}$/, '$1/:id');
  if (clean === '/' && signedIn) return TODAY;
  return Object.hasOwn(PAGES, clean) ? PAGES[clean] : NOT_FOUND;
}
export const fullTitle = (page) => `${page.title} | ${SITE.name}`;
export const robotsFor = (page) => (page.index ? 'index, follow, max-image-preview:large' : 'noindex');

const escape = (text) => text.replace(/[&<>"]/g, (letter) => `&#${letter.charCodeAt(0)};`);

const structuredData = (origin) => ({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', '@id': `${origin}/#website`, name: SITE.name, url: `${origin}/`, inLanguage: 'en' },
    {
      '@type': 'WebApplication',
      name: SITE.name,
      url: `${origin}/`,
      description: HOME,
      image: `${origin}${SITE.image}`,
      applicationCategory: 'EducationalApplication',
      operatingSystem: 'Any',
      browserRequirements: 'Requires JavaScript',
      inLanguage: 'en',
      featureList: ['Weekly class timetable', 'Automatic study planning', 'Homework and assignment tracker', 'Exam countdowns and revision topics', 'Flashcards with spaced repetition', 'Class notes by subject', 'Focus timer', 'Study time charts'],
      isPartOf: { '@id': `${origin}/#website` },
    },
  ],
});

// The tags for one page, as HTML. origin is the public address without a slash at the end.
export function headFor(path, page, origin) {
  const title = escape(fullTitle(page));
  const description = escape(page.description);
  const url = `${origin}${path}`;
  const tags = [`<title>${title}</title>`, `<meta name="description" content="${description}" />`, `<meta name="robots" content="${robotsFor(page)}" />`];
  if (page.index) {
    tags.push(
      `<link rel="canonical" href="${url}" />`,
      '<meta property="og:type" content="website" />',
      `<meta property="og:site_name" content="${SITE.name}" />`,
      '<meta property="og:locale" content="en_US" />',
      `<meta property="og:title" content="${title}" />`,
      `<meta property="og:description" content="${description}" />`,
      `<meta property="og:url" content="${url}" />`,
      `<meta property="og:image" content="${origin}${SITE.image}" />`,
      '<meta property="og:image:width" content="1200" />',
      '<meta property="og:image:height" content="630" />',
      `<meta property="og:image:alt" content="${escape(SITE.imageAlt)}" />`,
      '<meta name="twitter:card" content="summary_large_image" />',
      `<meta name="twitter:title" content="${title}" />`,
      `<meta name="twitter:description" content="${description}" />`,
      `<meta name="twitter:image" content="${origin}${SITE.image}" />`,
    );
  }
  if (path === '/' && page.index) tags.push(`<script type="application/ld+json">${JSON.stringify(structuredData(origin)).replaceAll('<', '\\u003c')}</script>`);
  return tags.join('\n    ');
}
