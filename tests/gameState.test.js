import { describe, it, expect, beforeEach } from 'vitest';
import gameState from '../src/js/gameState.js';
import {
    MIDDLE_LANE,
    INITIAL_ROLLING_SPEED,
    INITIAL_RELEASE_INTERVAL,
} from '../src/js/constants.js';

describe('GameState', () => {
    beforeEach(() => {
        gameState.reset();
    });

    describe('initial state', () => {
        it('should start with score 0', () => {
            expect(gameState.score).toBe(0);
        });

        it('should start in middle lane', () => {
            expect(gameState.currentLane).toBe(MIDDLE_LANE);
        });

        it('should not be collided', () => {
            expect(gameState.hasCollided).toBe(false);
        });

        it('should not be paused', () => {
            expect(gameState.isPaused).toBe(false);
        });

        it('should not be jumping', () => {
            expect(gameState.jumping).toBe(false);
        });

        it('should have initial rolling speed', () => {
            expect(gameState.rollingSpeed).toBe(INITIAL_ROLLING_SPEED);
        });

        it('should have initial release interval', () => {
            expect(gameState.releaseInterval).toBe(INITIAL_RELEASE_INTERVAL);
        });
    });

    describe('reset()', () => {
        it('should reset score to 0', () => {
            gameState.score = 500;
            gameState.reset();
            expect(gameState.score).toBe(0);
        });

        it('should reset collision state', () => {
            gameState.hasCollided = true;
            gameState.reset();
            expect(gameState.hasCollided).toBe(false);
        });

        it('should reset lane to middle', () => {
            gameState.currentLane = 1;
            gameState.reset();
            expect(gameState.currentLane).toBe(MIDDLE_LANE);
        });

        it('should reset rolling speed', () => {
            gameState.rollingSpeed = 0.01;
            gameState.reset();
            expect(gameState.rollingSpeed).toBe(INITIAL_ROLLING_SPEED);
        });

        it('should reset release interval', () => {
            gameState.releaseInterval = 0.1;
            gameState.reset();
            expect(gameState.releaseInterval).toBe(INITIAL_RELEASE_INTERVAL);
        });

        it('should reset jumping state', () => {
            gameState.jumping = true;
            gameState.bounceValue = 0.5;
            gameState.reset();
            expect(gameState.jumping).toBe(false);
            expect(gameState.bounceValue).toBe(0);
        });

        it('should reset sky transition state', () => {
            gameState.currentSkyIndex = 2;
            gameState.transitionIndex = 100;
            gameState.reset();
            expect(gameState.currentSkyIndex).toBe(0);
            expect(gameState.transitionIndex).toBe(0);
        });
    });

    describe('state mutations', () => {
        it('should allow score increment', () => {
            gameState.score += 2;
            expect(gameState.score).toBe(2);
        });

        it('should allow lane changes', () => {
            gameState.currentLane = -1;
            expect(gameState.currentLane).toBe(-1);
            gameState.currentLane = 1;
            expect(gameState.currentLane).toBe(1);
        });

        it('should allow collision detection', () => {
            gameState.hasCollided = true;
            expect(gameState.hasCollided).toBe(true);
        });
    });
});
