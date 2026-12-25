const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
let gameInterval;
let gameOverTriggered = false;

const PORT = process.env.PORT || 3000;
const TICK_RATE = 100; // ms
  // let gameOverTriggered = false;
// let gameOverTriggered = false;
const GRID_SIZE = 20;
// Increase canvas resolution for a larger playing field
const CANVAS_W = 1600;
const CANVAS_H = 1200;
// Number of NPCs to spawn – random between 5 and 10 on each server start
const NUM_NPCS = Math.floor(Math.random() * 6) + 5;
// Max food items on the board
const MAX_FOODS = 50;
const DASH_COOLDOWN_MS = 10000;
const DASH_DURATION_MS = 1000;
const DOUBLE_PRESS_MS = 350;
let foods = [];
const npcIds = [];
let nextNpcIndex = 0;

// NPC helper functions
function createNPC() {
  const id = `npc-${nextNpcIndex++}`;
  npcIds.push(id);
  return {
    id,
    segments: [findRandomFreeRespawnPosition(snakes, id)],
    direction: { x: 1, y: 0 },
    directionQueue: [],
    color: '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0'),
    alive: true,
    score: 0,
    isNPC: true,
    respawnRemaining: 3,
    dashUntil: 0,
    dashCooldownUntil: 0,
    trapThreshold: Math.floor(Math.random() * 11) + 40
  };
}
function scheduleRespawn(snake) {
  if (!snake.isNPC || snake.respawnRemaining <= 0) return;
  snake.respawnRemaining--;
  setTimeout(() => {
    snake.segments = [{ x: Math.floor(Math.random() * (CANVAS_W / GRID_SIZE)), y: Math.floor(Math.random() * (CANVAS_H / GRID_SIZE)) }];
    snake.direction = { x: 1, y: 0 };
    snake.alive = true;
    snake.score = 0;
  }, 1000);
}

app.use(express.static(path.join(__dirname, 'public')));

  // In‑memory game state
  const snakes = {}; // key: socket.id, value: snake object

  function findFreeRespawnPosition(occupiedSnakes = snakes, excludeId = null) {
    const occupied = new Set();
    Object.values(occupiedSnakes).forEach(snake => {
      if (snake.id === excludeId || !snake.alive || !snake.segments) return;
      snake.segments.forEach(seg => occupied.add(`${seg.x},${seg.y}`));
    });

    const gridW = CANVAS_W / GRID_SIZE;
    const gridH = CANVAS_H / GRID_SIZE;
    const center = { x: Math.floor(gridW / 2), y: Math.floor(gridH / 2) };
    if (!occupied.has(`${center.x},${center.y}`)) return center;

    const freePositions = [];
    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        if (!occupied.has(`${x},${y}`)) freePositions.push({ x, y });
      }
    }

    if (freePositions.length === 0) {
      return { x: Math.floor(gridW / 2), y: Math.floor(gridH / 2) };
    }
    return freePositions[Math.floor(Math.random() * freePositions.length)];
  }

  function findRandomFreeRespawnPosition(occupiedSnakes = snakes, excludeId = null) {
    const occupied = new Set();
    Object.values(occupiedSnakes).forEach(snake => {
      if (snake.id === excludeId || !snake.alive || !snake.segments) return;
      snake.segments.forEach(seg => occupied.add(`${seg.x},${seg.y}`));
    });

    const gridW = CANVAS_W / GRID_SIZE;
    const gridH = CANVAS_H / GRID_SIZE;
    const freePositions = [];
    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        if (!occupied.has(`${x},${y}`)) freePositions.push({ x, y });
      }
    }

    if (freePositions.length === 0) {
      return { x: Math.floor(gridW / 2), y: Math.floor(gridH / 2) };
    }
    return freePositions[Math.floor(Math.random() * freePositions.length)];
  }

  function createSnake(id) {
  return {
    id,
      segments: [findFreeRespawnPosition(snakes)],
    direction: { x: 1, y: 0 },
    directionQueue: [],
    color: '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0'),
    alive: true,
    score: 0,
    respawnUntil: Date.now() + 2000,
    dashUntil: 0,
    dashCooldownUntil: 0,
    lastDirectionPress: null
  };
  }
  function createNPC() {
    const id = `npc-${nextNpcIndex++}`;
    npcIds.push(id);
    return {
      id,
      segments: [findRandomFreeRespawnPosition(snakes, id)],
      direction: { x: 1, y: 0 },
      color: '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0'),
      alive: true,
      score: 0,
      isNPC: true,
      respawnRemaining: 3,
      dashUntil: 0,
      dashCooldownUntil: 0,
      trapThreshold: Math.floor(Math.random() * 11) + 40
    };
  }
  function scheduleRespawn(snake) {
    if (!snake.isNPC || snake.respawnRemaining <= 0) return;
    snake.respawnRemaining--;
    setTimeout(() => {
      snake.segments = [{ x: Math.floor(Math.random() * (CANVAS_W / GRID_SIZE)), y: Math.floor(Math.random() * (CANVAS_H / GRID_SIZE)) }];
      snake.direction = { x: 1, y: 0 };
      snake.alive = true;
      snake.score = 0;
    }, 1000);
  }
  function scheduleRespawn(snake) {
    if (!snake.isNPC || snake.respawnRemaining <= 0) return;
    snake.respawnRemaining--;
    setTimeout(() => {
      snake.segments = [{ x: Math.floor(Math.random() * (CANVAS_W / GRID_SIZE)), y: Math.floor(Math.random() * (CANVAS_H / GRID_SIZE)) }];
      snake.direction = { x: 1, y: 0 };
      snake.alive = true;
      snake.score = 0;
    }, 1000);
  }

// Respawn an NPC after a short delay if it still has respawns left
function scheduleRespawn(snake) {
  if (!snake.isNPC || snake.respawnRemaining <= 0) return;
  snake.respawnRemaining -= 1;
   setTimeout(() => {
    // Reinitialize snake state
    const respawnPosition = findRandomFreeRespawnPosition(snakes, snake.id);
    snake.segments = [respawnPosition];
    snake.direction = { x: 1, y: 0 };
    snake.directionQueue = [];
    snake.alive = true;
    snake.score = 0;
    snake.dashUntil = 0;
    snake.dashCooldownUntil = 0;
    snake.lastDirectionPress = null;
    snake.respawnUntil = null;
    // Keep color and id same
     }, 1000);
}
// (no-op)

function spawnFood() {
  if (foods.length >= MAX_FOODS) return; // cap
  const x = Math.floor(Math.random() * (CANVAS_W / GRID_SIZE));
  const y = Math.floor(Math.random() * (CANVAS_H / GRID_SIZE));
  foods.push({ x, y });
}

function isSelfCollision(snake, head) {
  if (!snake || !snake.segments || snake.segments.length === 0) return false;
  for (let i = 1; i < snake.segments.length; i++) {
    if (snake.segments[i].x === head.x && snake.segments[i].y === head.y) {
      return true;
    }
  }
  return false;
}

function moveSnakeHead(snake, head, ateFood) {
  snake.segments.unshift(head);
  if (!ateFood && snake.segments.length > 1) {
    snake.segments.pop();
  }
  return isSelfCollision(snake, head);
}

function enqueueDirection(snake, dir) {
  if (!snake || !dir || typeof dir.x !== 'number' || typeof dir.y !== 'number') return;
  if (Math.abs(dir.x) + Math.abs(dir.y) !== 1) return;
  registerDashPress(snake, dir);

  if (!snake.directionQueue) snake.directionQueue = [];
  const previousDirection =
    snake.directionQueue.length > 0
      ? snake.directionQueue[snake.directionQueue.length - 1]
      : snake.direction;

  if (dir.x === -previousDirection.x && dir.y === -previousDirection.y) return;
  if (dir.x === previousDirection.x && dir.y === previousDirection.y) return;

  snake.directionQueue.push({ x: dir.x, y: dir.y });
  if (snake.directionQueue.length > 2) snake.directionQueue.shift();
}

function applyNextDirection(snake) {
  if (!snake || !snake.directionQueue || snake.directionQueue.length === 0) return;
  snake.direction = snake.directionQueue.shift();
}

function startDash(snake, now = Date.now()) {
  if (!snake || !snake.alive) return false;
  if (now < (snake.dashCooldownUntil || 0)) return false;
  snake.dashUntil = now + DASH_DURATION_MS;
  snake.dashCooldownUntil = now + DASH_COOLDOWN_MS;
  return true;
}

function isDashing(snake, now = Date.now()) {
  return Boolean(snake && now < (snake.dashUntil || 0));
}

function isSafeMove(snake, snakes, head, ateFood) {
  const gridW = CANVAS_W / GRID_SIZE;
  const gridH = CANVAS_H / GRID_SIZE;
  if (head.x < 0 || head.y < 0 || head.x >= gridW || head.y >= gridH) return false;

  if (snake && snake.segments) {
    for (let i = 0; i < snake.segments.length; i++) {
      const seg = snake.segments[i];
      const isTail = i === snake.segments.length - 1;
      if (seg.x === head.x && seg.y === head.y) {
        if (isTail && !ateFood) continue;
        return false;
      }
    }
  }

  return true;
}

function isWallCollision(head, gridW, gridH) {
  return (
    head.x < 0 ||
    head.y < 0 ||
    head.x >= gridW ||
    head.y >= gridH
  );
}

function killSnake(snake, foods, scheduleRespawnFn = scheduleRespawn) {
  if (!snake || !snake.alive) return;
  snake.segments.forEach(seg => foods.push({ x: seg.x, y: seg.y }));
  snake.segments = [];
  snake.alive = false;
  scheduleRespawnFn(snake);
}

function registerDashPress(snake, dir, now = Date.now()) {
  if (!snake || !dir) return false;
  const previous = snake.lastDirectionPress;
  if (
    previous &&
    previous.x === dir.x &&
    previous.y === dir.y &&
    now - previous.time <= DOUBLE_PRESS_MS
  ) {
    snake.lastDirectionPress = null;
    return startDash(snake, now);
  }

  snake.lastDirectionPress = { x: dir.x, y: dir.y, time: now };
  return false;
}

function calculateReachableArea(start, blocked, gridW, gridH) {
  const visited = new Set([`${start.x},${start.y}`]);
  const queue = [start];
  let reachableArea = 0;

  while (queue.length > 0) {
    const cell = queue.shift();
    reachableArea++;
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
      const x = cell.x + dx;
      const y = cell.y + dy;
      const key = `${x},${y}`;
      if (
        x >= 0 && y >= 0 &&
        x < gridW && y < gridH &&
        !blocked.has(key) &&
        !visited.has(key)
      ) {
        visited.add(key);
        queue.push({ x, y });
      }
    });
  }

  return reachableArea;
}

function chooseNPCDirection(snake, snakes, foods, gridW, gridH) {
  if (!snake || !snake.segments || snake.segments.length === 0) return null;

  const head = snake.segments[0];
  const possibleDirs = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 }
  ];

  const safeDirs = possibleDirs.filter(d =>
    !(d.x === -snake.direction.x && d.y === -snake.direction.y)
  ).filter(d => {
    const nx = head.x + d.x;
    const ny = head.y + d.y;
    if (nx < 0 || ny < 0 || nx >= gridW || ny >= gridH) return false;

    const nextFood = foods.some(f => f.x === nx && f.y === ny);
    for (const other of Object.values(snakes)) {
      if (!other.alive || !other.segments) continue;
      for (let i = 0; i < other.segments.length; i++) {
        const seg = other.segments[i];
        const isOwnTail = other.id === snake.id && i === other.segments.length - 1;
        if (seg.x === nx && seg.y === ny) {
          if (isOwnTail && !nextFood) continue;
          return false;
        }
      }
    }
    return true;
  });

  if (safeDirs.length === 0) return snake.direction;

  const trapThreshold =
    Number.isInteger(snake.trapThreshold)
      ? snake.trapThreshold
      : 40;

  if (snake.segments.length >= trapThreshold) {
    const trapTargets = Object.values(snakes).filter(other =>
      other &&
      other.id !== snake.id &&
      other.alive &&
      other.segments &&
      other.segments.length > 0 &&
      other.isNPC
    );
    if (trapTargets.length > 0) {
      let nearest = null;
      let nearestDistance = Infinity;
      trapTargets.forEach(other => {
        const distance =
          Math.abs(other.segments[0].x - head.x) +
          Math.abs(other.segments[0].y - head.y);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearest = other;
        }
      });

      // Only attempt a trap when a target is close and the hunter still has
      // enough open space. Otherwise continue growing by chasing food.
      const hunterArea = calculateReachableArea(
        head,
        new Set(
          Object.values(snakes).flatMap(other =>
            other.alive && other.segments
              ? other.segments
                  .filter((seg, i) =>
                    other.id !== snake.id ||
                    i !== other.segments.length - 1
                  )
                  .map(seg => `${seg.x},${seg.y}`)
              : []
          )
        ),
        gridW,
        gridH
      );
    const canTrap =
      nearestDistance <= 20 &&
      hunterArea >= Math.max(30, snake.segments.length * 2);

    if (canTrap) {
      let chosenDir = null;
      let bestScore = -Infinity;
      safeDirs.forEach(d => {
        const nx = head.x + d.x;
        const ny = head.y + d.y;
        const distance =
          Math.abs(nearest.segments[0].x - nx) +
          Math.abs(nearest.segments[0].y - ny);
        const blocked = new Set();
        Object.values(snakes).forEach(other => {
          if (!other.alive || !other.segments) return;
          other.segments.forEach((seg, i) => {
            const isOwnTail =
              other.id === snake.id &&
              i === other.segments.length - 1 &&
              !foods.some(f => f.x === nx && f.y === ny);
            if (!isOwnTail) blocked.add(`${seg.x},${seg.y}`);
          });
        });
        blocked.delete(`${nx},${ny}`);
        const reachableArea = calculateReachableArea(
          { x: nx, y: ny },
          blocked,
          gridW,
          gridH
        );
        const continuesForward =
          d.x === snake.direction.x && d.y === snake.direction.y;
        const score = -distance * 30 + reachableArea + (continuesForward ? 5 : 0);
        if (score > bestScore) {
          bestScore = score;
          chosenDir = d;
        }
      });
      return chosenDir || safeDirs[0];
    }
  }
  }

  if (foods.length === 0) return safeDirs[0];

  let chosenDir = null;
  let bestScore = -Infinity;

  safeDirs.forEach(d => {
    const nx = head.x + d.x;
    const ny = head.y + d.y;
    const nearestFood = foods.reduce((best, food) =>
      Math.min(best, Math.abs(food.x - nx) + Math.abs(food.y - ny)),
      Infinity
    );

    const blocked = new Set();
    const candidateHasFood = foods.some(f => f.x === nx && f.y === ny);
    Object.values(snakes).forEach(other => {
      if (!other.alive || !other.segments) return;
      other.segments.forEach((seg, i) => {
        const isOwnTail = other.id === snake.id && i === other.segments.length - 1;
        if (!isOwnTail || candidateHasFood) {
          blocked.add(`${seg.x},${seg.y}`);
        }
      });
    });
    blocked.delete(`${nx},${ny}`);

    const reachableArea = calculateReachableArea(
      { x: nx, y: ny },
      blocked,
      gridW,
      gridH
    );

    const continuesForward =
      d.x === snake.direction.x && d.y === snake.direction.y;
    const minimumExitArea = Math.max(12, snake.segments.length);
    const deadEndPenalty = reachableArea < minimumExitArea ? 1000 : 0;

    // Chase food strongly, while still rejecting dead ends and favoring the
    // current heading to avoid needless turning and circular routes.
    const score =
      -nearestFood * 20 +
      reachableArea +
      (continuesForward ? 8 : 0) -
      deadEndPenalty;

    if (score > bestScore) {
      bestScore = score;
      chosenDir = d;
    }
  });

  return chosenDir || safeDirs[0];
}

// Spawn initial food
for (let i = 0; i < 10; i++) spawnFood();
// Spawn NPCs
for (let i = 0; i < NUM_NPCS; i++) {
  const npc = createNPC();
  snakes[npc.id] = npc;
}

io.on('connection', socket => {
  console.log('New client:', socket.id);
  snakes[socket.id] = createSnake(socket.id);

  socket.emit('init', { id: socket.id, gridSize: GRID_SIZE, canvasW: CANVAS_W, canvasH: CANVAS_H });
  socket.emit('state', { snakes, foods });
  console.log('Initial state sent to', socket.id);
   // Handle reset request from a client
   socket.on('reset', () => {
     console.log('Reset requested by', socket.id);
     // Remove all snake entries and re‑create for every connected socket
     const connectedIds = Object.keys(snakes).filter(id => !id.startsWith('npc-'));
     connectedIds.forEach(id => {
       snakes[id] = createSnake(id);
     });
      // Remove old NPC entries
      Object.keys(snakes).forEach(id => {
        if (id.startsWith('npc-')) delete snakes[id];
      });
      // Reset game over state
      gameOverTriggered = false;
      // Restart the game loop so reset always resumes movement,
      // even if the previous loop was stopped on game over.
      startGameLoop();
     // Respawn NPCs
     nextNpcIndex = 0;
     npcIds.length = 0;
     for (let i = 0; i < NUM_NPCS; i++) {
       const npc = createNPC();
       snakes[npc.id] = npc;
     }
      // Clear and spawn food
      foods.length = 0;
     for (let i = 0; i < 5; i++) {
       spawnFood();
     }
     // Broadcast new state to everyone
     io.emit('state', { snakes, foods });
     console.log('Game reset and state broadcasted');
   });

  socket.on('direction', dir => {
    const snake = snakes[socket.id];
    if (!snake || !snake.alive) return;
    enqueueDirection(snake, dir);
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
    delete snakes[socket.id];
  });

  // Allow a player to revive themselves while NPCs stay alive
  socket.on('revive', () => {
    console.log('Revive requested by', socket.id);
    const snake = snakes[socket.id];
    if (!snake) return;
    if (snake.alive) return; // already alive
    const respawnPosition = findFreeRespawnPosition(snakes, socket.id);
    snake.segments = [respawnPosition];
    snake.direction = { x: 1, y: 0 };
    snake.directionQueue = [];
    snake.alive = true;
    snake.score = 0;
    snake.respawnUntil = Date.now() + 2000;
    snake.dashUntil = 0;
    snake.dashCooldownUntil = 0;
    snake.lastDirectionPress = null;
    startGameLoop();
    // Broadcast updated state
    io.emit('state', { snakes, foods });
  });
});

function updateGame() {
  Object.values(snakes).forEach(snake => {
    if (snake.alive) applyNextDirection(snake);
  });

  // Assign directions for NPCs using safety and reachable-area checks.
  Object.values(snakes).forEach(snake => {
    if (!snake.alive || !snake.segments || snake.segments.length === 0) return;
    if (snake.isNPC) {
      const chosenDir = chooseNPCDirection(
        snake,
        snakes,
        foods,
        CANVAS_W / GRID_SIZE,
        CANVAS_H / GRID_SIZE
      );
      if (chosenDir) snake.direction = chosenDir;
      if (Math.random() < 0.01) {
        startDash(snake);
      }
    }
  });
  // Move all snakes
  Object.values(snakes).forEach(snake => {
    if (!snake.alive || !snake.segments || snake.segments.length === 0) return;
    const stepCount = isDashing(snake) ? 2 : 1;
    for (let step = 0; step < stepCount && snake.alive; step++) {
      const head = {
        x: snake.segments[0].x + snake.direction.x,
        y: snake.segments[0].y + snake.direction.y
      };

      const foodIndex = foods.findIndex(f => f.x === head.x && f.y === head.y);
      if (isWallCollision(head, CANVAS_W / GRID_SIZE, CANVAS_H / GRID_SIZE)) {
        killSnake(snake, foods);
        break;
      }

      if (!isSafeMove(snake, snakes, head, foodIndex !== -1)) {
        killSnake(snake, foods);
        break;
      }

      const hitOtherSnake = Object.values(snakes).some(other =>
        other &&
        other.id !== snake.id &&
        other.alive &&
        other.segments &&
        other.segments.some(seg => seg.x === head.x && seg.y === head.y)
      );
      if (hitOtherSnake) {
        killSnake(snake, foods);
        break;
      }

      const ateFood = foodIndex !== -1;
      const collidedWithSelf = moveSnakeHead(snake, head, ateFood);
      if (collidedWithSelf) {
          killSnake(snake, foods);
          break;
        }

      // Food collision
      if (foodIndex !== -1) {
        foods.splice(foodIndex, 1);
        snake.score += 1;
        // grow: keep tail
        spawnFood();
      }
    }
  });

      // Collision between snakes (head to body)
      // Simplify collision detection to avoid duplicate segment handling.
      Object.values(snakes).forEach(snake => {
        if (!snake.alive || !snake.segments || snake.segments.length === 0) return;
        const head = snake.segments[0];
        Object.values(snakes).forEach(other => {
          if (!other.alive || !other.segments || other.segments.length === 0 || other.id === snake.id) return;
          // Check if any segment of the other snake occupies the head position
          if (other.segments.some(seg => seg.x === head.x && seg.y === head.y)) {
            snake.alive = false;
            // Convert body into food
            snake.segments.forEach(seg => foods.push({ x: seg.x, y: seg.y }));
            // Clear segments for rendering
            snake.segments = [];
            scheduleRespawn(snake);
          }
        });
      });

  io.emit('state', { snakes, foods });
  // Game‑over logic: if only one snake remains alive, broadcast a game over event
  const aliveSnakes = Object.values(snakes).filter(s =>
    s.alive && s.segments && s.segments.length > 0
  );
    if (!gameOverTriggered && aliveSnakes.length <= 1) {
    const winner = aliveSnakes[0] || null;
    // Only trigger game over if the winner is a player (not an NPC)
    if (winner && !winner.isNPC) {
      gameOverTriggered = true;
      io.emit('gameOver', {
        winnerId: winner.id,
        winnerScore: winner.score,
      });
      stopGameLoop();
    }
  }
  // console.log('State broadcasted'); // removed to stop console spam
}

function stopGameLoop() {
  if (gameInterval) {
    clearInterval(gameInterval);
    gameInterval = null;
  }
}

function startGameLoop() {
  stopGameLoop();
  gameInterval = setInterval(updateGame, TICK_RATE);
}

function startServer(port = PORT, maxAttempts = 10) {
  let attemptedPort = Number(port);
  let attempts = 0;

  const listen = () => {
    server.once('error', error => {
      if (error.code === 'EADDRINUSE' && attemptedPort !== 0) {
        if (attempts >= maxAttempts) {
          console.error(`Unable to find an open port after ${maxAttempts} attempts.`);
          process.exitCode = 1;
          return;
        }
        attempts += 1;
        attemptedPort += 1;
        console.warn(`Port ${attemptedPort - 1} is in use; trying port ${attemptedPort}.`);
        setImmediate(listen);
        return;
      }

      console.error('Failed to start server:', error);
      process.exitCode = 1;
    });

    server.listen(attemptedPort, () => {
      server.removeAllListeners('error');
      const address = server.address();
      const activePort = typeof address === 'object' && address ? address.port : attemptedPort;
      console.log(`Server listening on http://localhost:${activePort}`);
      server.once('close', stopGameLoop);
      startGameLoop();
    });
  };

  listen();
  return server;
}

if (require.main === module) {
  startServer();
}

module.exports = {
  app,
  server,
  startServer,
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
};