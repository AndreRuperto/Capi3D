import {
    MIDDLE_LANE,
    INITIAL_ROLLING_SPEED,
    INITIAL_RELEASE_INTERVAL,
    INITIAL_EXPLOSION_POWER,
} from './constants.js';

const gameState = {
    // Cena
    sceneWidth: window.innerWidth,
    sceneHeight: window.innerHeight,
    camera: null,
    scene: null,
    renderer: null,
    sun: null,
    rollingGroundSphere: null,
    capivara: null,
    mixer: null,
    clock: null,

    // Gameplay
    score: 0,
    hasCollided: false,
    isPaused: false,
    jumping: false,
    currentLane: MIDDLE_LANE,
    rollingSpeed: INITIAL_ROLLING_SPEED,
    releaseInterval: INITIAL_RELEASE_INTERVAL,
    bounceValue: 0,

    // Particulas
    particleGeometry: null,
    particles: null,
    explosionPower: INITIAL_EXPLOSION_POWER,

    // Ceu
    currentSkyIndex: 0,
    transitionIndex: 0,
    transitions: [],

    // Estrelas
    stars: null,
    starsMaterial: null,

    // UI
    scoreText: null,

    // Helpers
    sphericalHelper: null,

    // Callbacks
    onPauseToggle: null,

    reset() {
        this.score = 0;
        this.hasCollided = false;
        this.currentLane = MIDDLE_LANE;
        this.rollingSpeed = INITIAL_ROLLING_SPEED;
        this.releaseInterval = INITIAL_RELEASE_INTERVAL;
        this.bounceValue = 0;
        this.jumping = false;
        this.currentSkyIndex = 0;
        this.transitionIndex = 0;
    },
};

export default gameState;
