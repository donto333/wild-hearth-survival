import { emit } from '../core/events.mjs';
import { DAY_SECONDS } from '../world/journey.mjs';
import { rimPoint } from '../world/shell.mjs';
import { makeCreature, SPECIES } from './bestiary.mjs';
import { stagger } from './injury.mjs';

export function upcomingWaves(game, clock) {
  return game.forecasts[clock.index].arrivals.slice(game.arrivalIndex);
}

export function admitArrivals(game, clock) {
  if (!clock.night) return;
  const waves = game.forecasts[clock.index].arrivals;
  while (game.arrivalIndex < waves.length && waves[game.arrivalIndex].at <= clock.time - DAY_SECONDS) {
    const wave = waves[game.arrivalIndex++];
    const pack = [];
    if (wave.kind === 'matriarch') {
      game.broodNests = waves.filter(entry => entry.brood).map((entry, i) =>
        ({ ...entry, ...rimPoint(entry.side, i ? 0.18 : -0.18, 0.9) }));
    }
    for (let i = 0; i < wave.count; i++) {
      const spread = (i - (wave.count - 1) / 2) * 0.072;
      const point = rimPoint(wave.side, spread, 0.89);
      const creature = makeCreature(wave.kind, point, game.random());
      creature.entrySide = wave.side;
      creature.entryTime = wave.at;
      creature.brood = wave.brood;
      game.creatures.push(creature);
      pack.push(creature);
    }
    game.arrivals.push({ day: clock.day, ...wave, members: pack.map(({ kind, x, y, entrySide }) => ({ kind, x, y, entrySide })) });
    emit(game, 'arrival', rimPoint(wave.side, 0, 0.89), '', SPECIES[wave.kind].color);
    if (wave.brood) {
      const nest = game.broodNests.find(entry => entry.at === wave.at);
      if (nest) {
        nest.hatched = true;
        emit(game, 'brood', nest, 'BROOD HATCHING', '#ffc77c');
      }
      const matriarch = game.creatures.find(creature => creature.kind === 'matriarch' && creature.hp > 0);
      if (matriarch) {
        stagger(matriarch, 0.4);
        emit(game, 'brood', matriarch, 'BROOD CALL', '#ffc77c');
      }
    }
  }
}
