import { describe, it, expect } from 'vitest';
import {
    LEFT_LANE,
    MIDDLE_LANE,
    RIGHT_LANE,
    PATH_ANGLE_VALUES,
    WORLD_RADIUS,
    HERO_BASE_Y,
    GRAVITY,
    COLLISION_DISTANCE,
    INITIAL_ROLLING_SPEED,
    INITIAL_RELEASE_INTERVAL,
    DIFFICULTY_TIERS,
    SCORE_INCREMENT,
    COUNTDOWN_NUMBERS,
    SKY_COLORS_HEX,
    SKY_TRANSITION_STEPS,
    SKIN_MAP,
} from '../src/js/constants.js';

describe('Constants', () => {
    describe('Lane values', () => {
        it('should have correct lane positions', () => {
            expect(LEFT_LANE).toBe(-1);
            expect(MIDDLE_LANE).toBe(0);
            expect(RIGHT_LANE).toBe(1);
        });

        it('should have 3 path angle values', () => {
            expect(PATH_ANGLE_VALUES).toHaveLength(3);
            expect(PATH_ANGLE_VALUES[0]).toBeLessThan(PATH_ANGLE_VALUES[1]);
            expect(PATH_ANGLE_VALUES[1]).toBeLessThan(PATH_ANGLE_VALUES[2]);
        });
    });

    describe('World', () => {
        it('should have a positive world radius', () => {
            expect(WORLD_RADIUS).toBeGreaterThan(0);
        });
    });

    describe('Physics', () => {
        it('should have positive gravity', () => {
            expect(GRAVITY).toBeGreaterThan(0);
        });

        it('should have hero base Y above zero', () => {
            expect(HERO_BASE_Y).toBeGreaterThan(0);
        });

        it('should have a positive collision distance', () => {
            expect(COLLISION_DISTANCE).toBeGreaterThan(0);
        });
    });

    describe('Speed', () => {
        it('should have positive initial rolling speed', () => {
            expect(INITIAL_ROLLING_SPEED).toBeGreaterThan(0);
        });

        it('should have positive initial release interval', () => {
            expect(INITIAL_RELEASE_INTERVAL).toBeGreaterThan(0);
        });
    });

    describe('Difficulty tiers', () => {
        it('should have tiers in ascending score order', () => {
            for (let i = 1; i < DIFFICULTY_TIERS.length; i++) {
                expect(DIFFICULTY_TIERS[i].score).toBeGreaterThan(DIFFICULTY_TIERS[i - 1].score);
            }
        });

        it('should have increasing speeds', () => {
            for (let i = 1; i < DIFFICULTY_TIERS.length; i++) {
                expect(DIFFICULTY_TIERS[i].speed).toBeGreaterThanOrEqual(DIFFICULTY_TIERS[i - 1].speed);
            }
        });

        it('should all have speeds greater than initial speed', () => {
            DIFFICULTY_TIERS.forEach(tier => {
                expect(tier.speed).toBeGreaterThan(INITIAL_ROLLING_SPEED);
            });
        });
    });

    describe('Score', () => {
        it('should have positive score increment', () => {
            expect(SCORE_INCREMENT).toBeGreaterThan(0);
        });
    });

    describe('Countdown', () => {
        it('should count down from 3 to 1', () => {
            expect(COUNTDOWN_NUMBERS).toEqual([3, 2, 1]);
        });
    });

    describe('Sky colors', () => {
        it('should have 3 sky colors', () => {
            expect(SKY_COLORS_HEX).toHaveLength(3);
        });

        it('should have positive transition steps', () => {
            expect(SKY_TRANSITION_STEPS).toBeGreaterThan(0);
        });
    });

    describe('Skin map', () => {
        it('should have 4 skins', () => {
            expect(Object.keys(SKIN_MAP)).toHaveLength(4);
        });

        it('should include all expected skins', () => {
            expect(SKIN_MAP).toHaveProperty('capivara');
            expect(SKIN_MAP).toHaveProperty('samurai');
            expect(SKIN_MAP).toHaveProperty('oculos');
            expect(SKIN_MAP).toHaveProperty('aristocrata');
        });
    });
});
