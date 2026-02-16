import { describe, it, expect } from 'vitest';
import {
    DIFFICULTY_TIERS,
    INITIAL_ROLLING_SPEED,
    INITIAL_RELEASE_INTERVAL,
} from '../src/js/constants.js';

// Replica da logica de dificuldade extraida do main.js para teste isolado
function calculateDifficulty(score) {
    let speed = INITIAL_ROLLING_SPEED;
    let interval = INITIAL_RELEASE_INTERVAL;

    for (const tier of DIFFICULTY_TIERS) {
        if (score > tier.score) {
            speed = tier.speed;
            if (tier.interval !== undefined) {
                interval = tier.interval;
            }
        }
    }

    return { speed, interval };
}

describe('Difficulty progression', () => {
    it('should use initial values at score 0', () => {
        const { speed, interval } = calculateDifficulty(0);
        expect(speed).toBe(INITIAL_ROLLING_SPEED);
        expect(interval).toBe(INITIAL_RELEASE_INTERVAL);
    });

    it('should use initial values at score 50 (threshold not exceeded)', () => {
        const { speed, interval } = calculateDifficulty(50);
        expect(speed).toBe(INITIAL_ROLLING_SPEED);
        expect(interval).toBe(INITIAL_RELEASE_INTERVAL);
    });

    it('should increase speed at score 51', () => {
        const { speed } = calculateDifficulty(51);
        expect(speed).toBe(0.0035);
    });

    it('should decrease release interval at score 51', () => {
        const { interval } = calculateDifficulty(51);
        expect(interval).toBe(0.6);
    });

    it('should increase speed further at score 151', () => {
        const { speed, interval } = calculateDifficulty(151);
        expect(speed).toBe(0.004);
        expect(interval).toBe(0.5);
    });

    it('should reach max speed at score 1101', () => {
        const { speed } = calculateDifficulty(1101);
        expect(speed).toBe(0.0065);
    });

    it('should not change interval after score 500', () => {
        const { interval: at501 } = calculateDifficulty(501);
        const { interval: at701 } = calculateDifficulty(701);
        const { interval: at1101 } = calculateDifficulty(1101);

        expect(at501).toBe(0.3);
        expect(at701).toBe(0.3);
        expect(at1101).toBe(0.3);
    });

    it('should always increase or maintain speed as score rises', () => {
        let previousSpeed = 0;
        const scores = [0, 10, 51, 100, 151, 301, 501, 701, 901, 1101, 2000];

        for (const score of scores) {
            const { speed } = calculateDifficulty(score);
            expect(speed).toBeGreaterThanOrEqual(previousSpeed);
            previousSpeed = speed;
        }
    });
});
