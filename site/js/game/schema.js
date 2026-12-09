// SIMULATION namespace: GameStrategy, GameScenario, GameRun.
// This module must never import real-world schemas/libs (enforced by tests/isolation.test.js).
import { s } from '../schemas/s.js';

export const SIM_NAMESPACE = 'simulation';
export const ENGINE_VERSION = 'game-lab-engine/1.0.0';
export const SIM_DISCLAIMER =
  'Simulation only. This run uses simplified teaching models with assumed payoffs. It is not evidence about any real person, ' +
  'government or country, does not establish intent or causation, and cannot validate or calibrate any real-world assessment or forecast.';

export const GameStrategy = s.object({
  namespace: s.literal(SIM_NAMESPACE),
  id: s.id(),
  label: s.text(1, 80),
  description: s.text(1, 400),
  simplification: s.text(1, 300),
});

export const GameScenario = s.object(
  {
    namespace: s.literal(SIM_NAMESPACE),
    id: s.id(),
    name: s.text(1, 120),
    payoffs: s.object({ T: s.number(), R: s.number(), P: s.number(), S: s.number() }),
    strategyA: s.id(),
    strategyB: s.id(),
    strategyParams: s.object({ randomCooperateProbability: s.number({ min: 0, max: 1 }), generosity: s.number({ min: 0, max: 1 }) }),
    rounds: s.number({ min: 1, max: 200, int: true }),
    continuationProbability: s.nullable(s.number({ min: 0, max: 0.99 })),
    executionNoise: s.number({ min: 0, max: 0.5 }),
    perceptionError: s.number({ min: 0, max: 0.5 }),
    enforcement: s.object({ detectionProbability: s.number({ min: 0, max: 1 }), penalty: s.number({ min: 0, max: 20 }) }),
    seed: s.number({ min: 0, max: 4294967295, int: true }),
  },
  (v, p, i, fail) => {
    const { T, R, P, S } = v.payoffs;
    if (!(T > R && R > P && P > S)) fail('payoffs', 'a Prisoner\'s Dilemma needs T > R > P > S (this lab refuses to label other orderings a Prisoner\'s Dilemma)');
  },
);

export const GameRun = s.object({
  namespace: s.literal(SIM_NAMESPACE),
  id: s.id(),
  scenarioId: s.id(),
  scenarioSnapshot: s.any(),
  engineVersion: s.text(1, 60),
  seed: s.number({ int: true }),
  ranAt: s.datetime(),
  rounds: s.array(s.any(), { min: 1, max: 200 }),
  totals: s.object({ A: s.number(), B: s.number() }),
  disclaimer: s.text(1, 600),
});
