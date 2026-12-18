import assert from 'node:assert/strict';
import { buildActorDetail } from '../src/server/catalogue-api';
import { getMoviePremiereDateKey, isFutureComingSoonMovie, sortMoviesByLifecycle } from '../src/utils/catalogue-lifecycle';

// Test the ordering rules independently of the changing live TMDB catalogue.
const referenceDate = new Date('2026-12-18T12:00:00Z');
const fixtures = [
  { tmdbId: 5, status: 'collection', premiereDate: '2025-11-15' },
  { tmdbId: 2, status: 'coming-soon', premiereDate: '2027-01-01' },
  { tmdbId: 7, status: 'coming-soon', premiereDate: '2026-12-10' },
  { tmdbId: 3, status: 'coming-soon' },
  { tmdbId: 6, status: 'collection', premiereDate: '2026-12-10' },
  { tmdbId: 1, status: 'coming-soon', premiereDate: '2026-12-25' },
  { tmdbId: 8, status: 'collection' },
];
assert.deepEqual(
  sortMoviesByLifecycle(fixtures, referenceDate).map((movie) => movie.tmdbId),
  [1, 2, 3, 6, 7, 5, 8],
  'Upcoming movies are first in earliest-to-latest order, then released movies newest-to-oldest, with unknown dates last in each group and IDs breaking ties',
);

// Integration check: real actor filmography remains ordered correctly after catalogue refreshes.
const now = new Date();
const paulCampbell = buildActorDetail('62909', undefined, now);
assert.ok(paulCampbell, 'Paul Campbell actor fixture should exist');
const filmography = paulCampbell.filmography;
assert.ok(filmography.some((movie) => movie.tmdbId === 1773042), 'Return to Santa should remain in the filmography');

for (let index = 1; index < filmography.length; index++) {
  const previous = filmography[index - 1];
  const current = filmography[index];
  const previousUpcoming = isFutureComingSoonMovie(previous, now);
  const currentUpcoming = isFutureComingSoonMovie(current, now);
  assert.ok(previousUpcoming || !currentUpcoming, 'upcoming movies should precede released movies');
  if (previousUpcoming !== currentUpcoming) continue;

  const previousDate = getMoviePremiereDateKey(previous);
  const currentDate = getMoviePremiereDateKey(current);
  if (previousDate === currentDate) {
    assert.ok(previous.tmdbId <= current.tmdbId, 'equal dates should use TMDB ID order');
  } else if (!previousDate) {
    assert.fail('movies with unknown dates should follow known dates within their group');
  } else if (currentDate) {
    assert.ok(previousUpcoming ? previousDate < currentDate : previousDate > currentDate,
      'upcoming dates should ascend and released dates should descend');
  }
}

console.log('Actor filmography lifecycle ordering passed.');
