import { craftingLayout } from '../hud/crafting.js';
import { hudRects } from '../hud/field-hud.js';
import { DAY_SECONDS } from '../world/journey.mjs';

export function attachPlaytestHook(query, read, canvas, sound, advance) {
  if (query.get('playtest') !== '1') return;
  window.__mossbackPlaytest = Object.freeze({
    snapshot() {
      const { game, ui, camera, width, height, unit, viewport } = read();
      return structuredClone({
        screen: ui.screen, crafting: ui.crafting, placement: ui.placement, muted: ui.muted,
        focused: document.activeElement === canvas, audio: sound.state,
        elapsed: game.elapsed, clock: game.clock, seed: game.seed, player: game.player,
        outcome: game.outcome, inventory: game.inventory, weapon: game.weapon,
        hearth: game.world.hearth, structures: game.world.structures, cooldown: game.cooldown,
        stats: game.stats, flare: game.flare, flareRest: game.flareRest,
        nodes: game.world.nodes.filter(node => Math.hypot(node.x - game.player.x, node.y - game.player.y) < 180),
        creatures: game.creatures, arrivals: game.arrivals, forecast: game.forecasts[game.clock.index],
        duskAt: DAY_SECONDS - 16, camera, craftPanel: craftingLayout(game, width, height),
        hud: hudRects(game, ui, width, height),
        viewport: { left: viewport.left, top: viewport.top, width, height, unit },
      });
    },
    grantMaterials(items) {
      const { game } = read();
      for (const id of Object.keys(game.inventory)) if (Number.isInteger(items[id])) game.inventory[id] += items[id];
    },
    advanceSimulation(seconds) {
      advance(Math.min(115, Math.max(0, seconds)));
    },
  });
}
