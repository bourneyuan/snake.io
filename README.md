# Snake.io

A real-time, browser-based multiplayer snake game built with Node.js, Express,
Socket.io, and the HTML Canvas API.

![Gameplay with long NPC snakes](assets/gameplay-long-npcs.png)

## Features

### Multiplayer and game state

- Multiple human players can connect simultaneously.
- Every player and NPC has an individual score and visible snake body.
- Food grows each snake and respawns on the board.
- The winner is announced and the game can be reset from the overlay.
- Players can revive individually without resetting the NPC population.

### Movement and controls

- Control a snake with the Arrow keys or WASD.
- Rapid direction input is queued to prevent invalid 180-degree turns.
- Opposite turns are rejected during direct movement.
- Tail-vacating cells are treated safely when a snake turns.
- Dash mode moves twice per tick for one second.
- Dash has a 10-second cooldown.
- The scoreboard shows whether Dash is ready or unavailable.

### Collision and respawn behavior

- Wall, self-body, and other-snake collisions convert the body into food.
- Cross-snake head and body collisions are detected.
- Respawning avoids occupied snake cells.
- Human players prefer the center position and receive a visible respawn flash.
- The player flash alternates rapidly between white and the player's own color.
- A 3x3 area around the respawned head also flashes for easy identification.
- NPCs respawn on random free positions and do not flash.

### NPC intelligence

- NPCs choose safe directions instead of blindly chasing food.
- Routing checks walls, occupied cells, reachable area, and dead ends.
- NPCs balance food pursuit with escape-space awareness.
- Large NPCs can enter trap pursuit at a randomized threshold of 40-50 segments.
- NPCs fall back to food chasing when no nearby target or safe trap setup exists.
- NPCs can use Dash when its cooldown is available.

### Rendering

- Large 1600x1200 game canvas with a 20-pixel grid.
- Colored snake heads with eyes and a directional tongue.
- Tapered, progressively lighter tail segments.
- Full-contrast player respawn effect.
- Live scoreboard for player and NPC state.

## Controls

| Key | Action |
| --- | --- |
| Arrow Up / W | Move up |
| Arrow Down / S | Move down |
| Arrow Left / A | Move left |
| Arrow Right / D | Move right |
| Press the current direction twice quickly | Dash |

## Getting Started

```powershell
cd G:\code_repo\snake.io
npm install
npm start
```

Open `http://localhost:3000` in one or more browser tabs.

If port 3000 is occupied, the server tries the next available port.

## Testing

```powershell
npm test
```

The Node test suite covers:

- Tail and self-collision behavior
- Vacating-tail movement
- NPC food routing and trap behavior
- Respawn placement
- Rapid turn queueing
- Dash activation and cooldown
- Wall and cross-snake collisions
- HTTP server startup

## Development

```powershell
npm run dev
```

## Technology

- Node.js
- Express
- Socket.io
- HTML Canvas
- Node.js test runner