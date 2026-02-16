// === Constantes do Jogo ===

// Lanes (pistas)
export const LEFT_LANE = -1;
export const MIDDLE_LANE = 0;
export const RIGHT_LANE = 1;

// Angulos das pistas na esfera
export const PATH_ANGLE_VALUES = [1.52, 1.57, 1.62];

// Mundo
export const WORLD_RADIUS = 26;

// Fisica
export const HERO_BASE_Y = 2;
export const INITIAL_BOUNCE_VALUE = 0.1;
export const GRAVITY = 0.005;
export const COLLISION_DISTANCE = 0.8;

// Velocidade
export const INITIAL_ROLLING_SPEED = 0.003;
export const INITIAL_RELEASE_INTERVAL = 0.8;

// Particulas
export const PARTICLE_COUNT = 20;
export const EXPLOSION_PARTICLE_COUNT = 1000;
export const INITIAL_EXPLOSION_POWER = 1.06;
export const EXPLOSION_RESET_POWER = 1.07;
export const EXPLOSION_MIN_POWER = 1.005;
export const EXPLOSION_DECAY = 0.001;

// Camera
export const CAMERA_FOV = 60;
export const CAMERA_NEAR = 0.1;
export const CAMERA_FAR = 1000;
export const CAMERA_GAME_POSITION = { x: 0, y: 3, z: 6.5 };
export const CAMERA_TRANSITION_DURATION = 2;

// Esfera do terreno
export const SPHERE_SIDES = 40;
export const SPHERE_TIERS = 40;
export const SPHERE_MAX_HEIGHT = 0.07;

// Pool de arvores
export const MAX_TREES_IN_POOL = 50;
export const TREE_SIDES = 8;
export const TREE_TIERS = 6;
export const TREE_OUT_OF_VIEW_Z = 6;

// Cores do ceu
export const SKY_COLORS_HEX = [0x7EC8E3, 0xE8854A, 0x0A0A2E];
export const SKY_TRANSITION_STEPS = 500;
export const SKY_TRANSITION_START_SCORE = 100;

// Neblina
export const FOG_DENSITY = 0.018;

// Nuvens
export const CLOUD_COUNT = 12;
export const CLOUD_SPHERE_RADIUS = 80;

// Estrelas
export const STAR_COUNT = 400;
export const STAR_SPHERE_RADIUS = 200;

// Progressao de dificuldade
export const DIFFICULTY_TIERS = [
    { score: 50,   speed: 0.0035, interval: 0.6 },
    { score: 150,  speed: 0.004,  interval: 0.5 },
    { score: 300,  speed: 0.0045, interval: 0.4 },
    { score: 500,  speed: 0.005,  interval: 0.3 },
    { score: 700,  speed: 0.0055 },
    { score: 900,  speed: 0.006 },
    { score: 1100, speed: 0.0065 },
];

// Pontuacao
export const SCORE_INCREMENT = 2;

// Countdown
export const COUNTDOWN_NUMBERS = [3, 2, 1];
export const COUNTDOWN_INTERVAL_MS = 1000;

// Mapeamento de skins
export const SKIN_MAP = {
    capivara: 'capivaraPadrao',
    samurai: 'capivaraSamurai',
    oculos: 'capivaraOculos',
    aristocrata: 'capivaraAristocrata',
};
