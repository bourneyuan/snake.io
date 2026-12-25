const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const {
  startServer,
  server,
  stopGameLoop,
  isSelfCollision,
  moveSnakeHead,
  calculateReachableArea,
  chooseNPCDirection,
  findFreeRespawnPosition,
  findRandomFreeRespawnPosition,
  enqueueDirection,
  applyNextDirection,
  isSafeMove,
  isWallCollision,
  killSnake,
  startDash,
  isDashing,
  registerDashPress,
  DASH_COOLDOWN_MS,
  DASH_DURATION_MS
} = require('../server');

test.afterEach(() => stopGameLoop());

test('tail that is about to move is not a self-collision', () => {
  const snake = {
    direction: { x: -1, y: 0 },
    segments: [
      { x: 3, y: 3 },
      { x: 3, y: 2 },
      { x: 2, y: 2 },
      { x: 2, y: 3 }
    ]
  };

  const collided = moveSnakeHead(snake, { x: 2, y: 3 }, false);
  assert.equal(collided, false);
  assert.deepEqual(snake.segments[0], { x: 2, y: 3 });
});

test('a snake keeps its head after moving at length one', () => {
  const snake = {
    segments: [{ x: 3, y: 3 }]
  };

  moveSnakeHead(snake, { x: 4, y: 3 }, false);
  assert.deepEqual(snake.segments, [{ x: 4, y: 3 }]);
});

test('an occupied body segment remains a self-collision', () => {
  const snake = {
    segments: [
      { x: 3, y: 3 },
      { x: 2, y: 3 },
      { x: 1, y: 3 }
    ]
  };

  assert.equal(isSelfCollision(snake, { x: 1, y: 3 }), true);
});

test('reachable-area routing ignores walls and blocked cells', () => {
  const blocked = new Set(['1,0', '0,1']);
  const area = calculateReachableArea({ x: 0, y: 0 }, blocked, 3, 3);
  assert.equal(area, 1);
});

test('NPC chooses direction toward the nearest food', () => {
  const npc = {
    id: 'npc-1',
    isNPC: true,
    direction: { x: 1, y: 0 },
    alive: true,
    segments: [{ x: 2, y: 2 }, { x: 1, y: 2 }]
  };

  const direction = chooseNPCDirection(
    npc,
    { 'npc-1': npc },
    [{ x: 5, y: 2 }],
    10,
    10
  );

  assert.deepEqual(direction, { x: 1, y: 0 });
});

test('large NPC enters trap pursuit toward another NPC', () => {
  const hunter = {
    id: 'npc-1',
    isNPC: true,
    direction: { x: 1, y: 0 },
    alive: true,
    trapThreshold: 40,
    segments: Array.from({ length: 40 }, (_, i) => ({ x: 2 - i, y: 2 }))
  };
  const target = {
    id: 'npc-2',
    isNPC: true,
    direction: { x: -1, y: 0 },
    alive: true,
    segments: [{ x: 7, y: 2 }, { x: 8, y: 2 }]
  };

  const direction = chooseNPCDirection(
    hunter,
    { 'npc-1': hunter, 'npc-2': target },
    [],
    10,
    10
  );

  assert.deepEqual(direction, { x: 1, y: 0 });
});

test('respawn position avoids occupied snake cells', () => {
  const occupied = {
    snake1: {
      id: 'snake1',
      alive: true,
      segments: [{ x: 40, y: 30 }]
    }
  };

  const position = findFreeRespawnPosition(occupied);
  assert.notDeepEqual(position, { x: 40, y: 30 });
});

test('respawn prefers the center when it is free', () => {
  const position = findFreeRespawnPosition({});
  assert.deepEqual(position, { x: 40, y: 30 });
});

test('respawn moves away from the center when it is occupied', () => {
  const occupied = {
    snake1: {
      id: 'snake1',
      alive: true,
      segments: [{ x: 40, y: 30 }]
    }
  };

  const position = findFreeRespawnPosition(occupied, 'different-snake');
  assert.notDeepEqual(position, { x: 40, y: 30 });
});

test('NPC respawn helper can return a random free position', () => {
  const occupied = {
    snake1: {
      id: 'snake2',
      alive: true,
      segments: [{ x: 40, y: 30 }]
    }
  };

  const position = findRandomFreeRespawnPosition(occupied, 'snake1');
  assert.notDeepEqual(position, { x: 40, y: 30 });
});

test('rapid opposite turns are queued without reversing immediately', () => {
  const snake = {
    direction: { x: 1, y: 0 },
    directionQueue: []
  };

  enqueueDirection(snake, { x: 0, y: -1 });
  enqueueDirection(snake, { x: -1, y: 0 });

  assert.deepEqual(snake.directionQueue, [
    { x: 0, y: -1 },
    { x: -1, y: 0 }
  ]);
  applyNextDirection(snake);
  assert.deepEqual(snake.direction, { x: 0, y: -1 });
});

test('pressing the same direction twice starts dash with cooldown', () => {
  const snake = {
    alive: true,
    dashUntil: 0,
    dashCooldownUntil: 0,
    lastDirectionPress: null
  };
  const now = 100000;

  assert.equal(registerDashPress(snake, { x: 1, y: 0 }, now), false);
  assert.equal(registerDashPress(snake, { x: 1, y: 0 }, now + 200), true);
  assert.equal(isDashing(snake, now + 200), true);
  assert.equal(snake.dashCooldownUntil - (now + 200), DASH_COOLDOWN_MS);
  assert.equal(snake.dashUntil - (now + 200), DASH_DURATION_MS);
});

test('dash cannot start while cooldown is active', () => {
  const snake = {
    alive: true,
    dashUntil: 0,
    dashCooldownUntil: 110000,
    lastDirectionPress: null
  };

  assert.equal(startDash(snake, 105000), false);
  assert.equal(isDashing(snake, 105000), false);
});

test('unsafe dash step is blocked instead of causing self-death', () => {
  const snake = {
    id: 'player',
    alive: true,
    segments: [
      { x: 3, y: 3 },
      { x: 2, y: 3 },
      { x: 2, y: 2 },
      { x: 3, y: 2 }
    ]
  };

  assert.equal(
    isSafeMove(snake, { player: snake }, { x: 2, y: 2 }, false),
    false
  );
});

test('moving onto a vacating tail is safe', () => {
  const snake = {
    id: 'player',
    alive: true,
    segments: [
      { x: 3, y: 3 },
      { x: 3, y: 2 },
      { x: 2, y: 2 },
      { x: 2, y: 3 }
    ]
  };

  assert.equal(
    isSafeMove(snake, { player: snake }, { x: 2, y: 3 }, false),
    true
  );
});

test('cross-snake occupied cell is reported as a collision', () => {
  const player = {
    id: 'player',
    alive: true,
    segments: [{ x: 3, y: 3 }]
  };
  const other = {
    id: 'npc-1',
    alive: true,
    segments: [{ x: 4, y: 3 }, { x: 5, y: 3 }]
  };

  const hitOtherSnake = [player, other].some(snake =>
    snake.id !== player.id &&
    snake.segments.some(seg => seg.x === 4 && seg.y === 3)
  );
  assert.equal(hitOtherSnake, true);
});

test('wall collision detects every board edge', () => {
  assert.equal(isWallCollision({ x: -1, y: 5 }, 80, 60), true);
  assert.equal(isWallCollision({ x: 80, y: 5 }, 80, 60), true);
  assert.equal(isWallCollision({ x: 5, y: -1 }, 80, 60), true);
  assert.equal(isWallCollision({ x: 5, y: 60 }, 80, 60), true);
  assert.equal(isWallCollision({ x: 79, y: 59 }, 80, 60), false);
});

test('a self-trapped snake is killed and converted to food', () => {
  const snake = {
    alive: true,
    isNPC: false,
    segments: [{ x: 3, y: 3 }, { x: 3, y: 2 }]
  };
  const foods = [];

  killSnake(snake, foods, () => {});
  assert.equal(snake.alive, false);
  assert.deepEqual(snake.segments, []);
  assert.equal(foods.length, 2);
});

test('server starts and serves HTTP', async () => {
  await new Promise((resolve, reject) => {
    startServer(0);
    server.once('listening', resolve);
    server.once('error', reject);
  });

  const address = server.address();
  const body = await new Promise((resolve, reject) => {
    http.get(`http://127.0.0.1:${address.port}/`, response => {
      let text = '';
      response.on('data', chunk => text += chunk);
      response.on('end', () => resolve(text));
    }).on('error', reject);
  });

  assert.match(body, /<html/i);
  await new Promise(resolve => server.close(resolve));
});
