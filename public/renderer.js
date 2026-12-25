const socket = io();

let canvas, ctx;
let gridSize, canvasW, canvasH;
let snakes = {};
let foods = [];
let mySnakeId = null;
let resetBtn, reviveBtn, scoreboardDiv;
let gameOverActive = false;

function init({ id, gridSize: g, canvasW: w, canvasH: h }) {
  canvas = document.getElementById('gameCanvas');
  ctx = canvas.getContext('2d');
  canvas.width = w;
  canvas.height = h;
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  canvas.tabIndex = 0;
  canvas.focus();
  gridSize = g;
  canvasW = w;
  canvasH = h;
  mySnakeId = id;
  resetBtn = document.getElementById('resetBtn');
  reviveBtn = document.getElementById('reviveBtn');
  if (!reviveBtn) {
    reviveBtn = document.createElement('button');
    reviveBtn.id = 'reviveBtn';
    reviveBtn.textContent = 'Revive';
    reviveBtn.style.position = 'absolute';
    reviveBtn.style.top = '70%';
    reviveBtn.style.left = '50%';
    reviveBtn.style.transform = 'translate(-50%, -50%)';
    reviveBtn.style.padding = '12px 24px';
    reviveBtn.style.fontSize = '18px';
    reviveBtn.style.zIndex = '10';
    reviveBtn.style.display = 'none';
    document.body.appendChild(reviveBtn);
  }
  // create scoreboard
  if (!scoreboardDiv) {
    scoreboardDiv = document.createElement('div');
    scoreboardDiv.id = 'scoreboard';
    scoreboardDiv.style.position = 'absolute';
    scoreboardDiv.style.top = '10px';
    scoreboardDiv.style.right = '10px';
    scoreboardDiv.style.background = 'rgba(0,0,0,0.5)';
    scoreboardDiv.style.color = 'white';
    scoreboardDiv.style.padding = '10px';
    scoreboardDiv.style.fontFamily = 'monospace';
    scoreboardDiv.style.zIndex = '10';
    document.body.appendChild(scoreboardDiv);
  }
  // game over overlay
  let overlay = document.getElementById('gameOverOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'gameOverOverlay';
      overlay.style.position = 'fixed';
      overlay.style.top = '0';
      overlay.style.left = '0';
      overlay.style.width = '100%';
      overlay.style.height = '100%';
      overlay.style.background = 'rgba(0,0,0,0.7)';
      overlay.style.color = 'white';
      overlay.style.display = 'none';
      overlay.style.flexDirection = 'column';
      overlay.style.justifyContent = 'center';
      overlay.style.alignItems = 'center';
      overlay.style.fontSize = '2em';
      overlay.style.zIndex = '1000';
      const winnerText = document.createElement('div');
      winnerText.id = 'winnerText';
      overlay.appendChild(winnerText);
      const resetBtnEl = document.createElement('button');
      resetBtnEl.id = 'resetBtn';
      resetBtnEl.textContent = 'Reset Game';
      resetBtnEl.style.marginTop = '20px';
      resetBtnEl.style.padding = '10px 20px';
      resetBtnEl.style.fontSize = '1em';
      resetBtnEl.style.cursor = 'pointer';
      overlay.appendChild(resetBtnEl);
      // Create revive button in overlay
      const reviveBtnEl = document.createElement('button');
      reviveBtnEl.id = 'reviveBtn';
      reviveBtnEl.textContent = 'Revive';
      reviveBtnEl.style.marginTop = '10px';
      reviveBtnEl.style.padding = '10px 20px';
      reviveBtnEl.style.fontSize = '1em';
      reviveBtnEl.style.cursor = 'pointer';
      reviveBtnEl.style.display = 'none';
      overlay.appendChild(reviveBtnEl);
      document.body.appendChild(overlay);
      resetBtn = resetBtnEl;
      reviveBtn = reviveBtnEl;
    }
}

function lightenHexColor(hex, amount) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const value = hex.slice(1);
  const red = parseInt(value.slice(0, 2), 16);
  const green = parseInt(value.slice(2, 4), 16);
  const blue = parseInt(value.slice(4, 6), 16);
  const mixed = channel => Math.round(channel + (255 - channel) * amount);
  return `#${mixed(red).toString(16).padStart(2, '0')}${mixed(green).toString(16).padStart(2, '0')}${mixed(blue).toString(16).padStart(2, '0')}`;
}

function render() {
  if (!ctx) return;
  ctx.fillStyle = '#222';
  ctx.fillRect(0, 0, canvasW, canvasH);
  ctx.fillStyle = 'red';
  foods.forEach(f => ctx.fillRect(f.x * gridSize, f.y * gridSize, gridSize, gridSize));
  Object.values(snakes).forEach(snake => {
    if (!snake.alive) return;
    const blinking = snake.respawnUntil && Date.now() < snake.respawnUntil;
    const useWhiteFlash = blinking && Math.floor(Date.now() / 100) % 2 === 0;
    if (blinking && snake.segments.length > 0) {
      const head = snake.segments[0];
      const headX = head.x * gridSize;
      const headY = head.y * gridSize;

      ctx.save();
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          ctx.globalAlpha = useWhiteFlash ? 0.38 : 0.14;
          ctx.fillStyle = useWhiteFlash ? 'white' : snake.color;
          ctx.fillRect(
            headX + dx * gridSize,
            headY + dy * gridSize,
            gridSize,
            gridSize
          );
        }
      }

      ctx.globalAlpha = 1;
      ctx.strokeStyle = useWhiteFlash ? 'white' : snake.color;
      ctx.lineWidth = 4;
      ctx.strokeRect(
        headX - gridSize,
        headY - gridSize,
        gridSize * 3,
        gridSize * 3
      );
      ctx.restore();
    }
    snake.segments.forEach((seg, idx) => {
      const x = seg.x * gridSize;
      const y = seg.y * gridSize;
      ctx.globalAlpha = 1;
      if (idx === 0) {
        ctx.fillStyle = useWhiteFlash ? 'white' : snake.color;
        ctx.fillRect(x, y, gridSize, gridSize);
        if (blinking) {
          ctx.strokeStyle = useWhiteFlash ? snake.color : 'white';
          ctx.lineWidth = 4;
          ctx.strokeRect(x - 2, y - 2, gridSize + 4, gridSize + 4);
        }
        // eyes
        const eyeSize = gridSize / 4;
        const eyeOffsetX = gridSize / 4;
        const eyeOffsetY = gridSize / 4;
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.arc(x + eyeOffsetX, y + eyeOffsetY, eyeSize / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x + gridSize - eyeOffsetX, y + eyeOffsetY, eyeSize / 2, 0, Math.PI * 2);
        ctx.fill();
        // tongue
        ctx.strokeStyle = 'red';
        ctx.lineWidth = 2;
        ctx.beginPath();
        const dir = snake.direction;
        ctx.moveTo(x + gridSize / 2, y + gridSize / 2);
        ctx.lineTo(x + gridSize / 2 + dir.x * gridSize / 2, y + gridSize / 2 + dir.y * gridSize / 2);
        ctx.stroke();
      } else {
        const tailDistance = snake.segments.length - 1 - idx;
        if (tailDistance < 5) {
          const size = gridSize * (0.35 + tailDistance * 0.13);
          const offset = (gridSize - size) / 2;
          ctx.fillStyle = useWhiteFlash
            ? 'white'
            : lightenHexColor(snake.color, 0.25 + tailDistance * 0.12);
          ctx.fillRect(x + offset, y + offset, size, size);
        } else {
          ctx.fillStyle = snake.color;
          ctx.fillRect(x, y, gridSize, gridSize);
        }
      }
    });
  });
}

function updateScoreboard() {
  if (!scoreboardDiv) return;
  const rows = Object.values(snakes).map(snake => {
    const label = snake.isNPC ? `NPC-${snake.id.split('-')[1]}` : snake.id;
    const now = Date.now();
    const remaining = Math.max(0, Math.ceil(((snake.dashCooldownUntil || 0) - now) / 1000));
    const dashStatus = remaining > 0
      ? `Dash CD: ${remaining}s`
      : 'Dash ready';
    return `<div>${label}: ${snake.segments.length} · ${dashStatus}</div>`;
  });
  scoreboardDiv.innerHTML = rows.join('');
}

function showResetButton() {
  const overlay = document.getElementById('gameOverOverlay');
  overlay.style.display = 'flex';
  const resetBtnEl = overlay.querySelector('#resetBtn');
  resetBtnEl.onclick = () => {
    socket.emit('reset');
    overlay.style.display = 'none';
    gameOverActive = false;
  };
  const reviveBtnEl = overlay.querySelector('#reviveBtn');
  if (reviveBtnEl) {
    reviveBtnEl.disabled = false;
    reviveBtnEl.style.display = 'block';
    reviveBtnEl.style.cursor = 'pointer';
    reviveBtnEl.style.opacity = '1';
    reviveBtnEl.onclick = () => {
      socket.emit('revive');
      overlay.style.display = 'none';
      reviveBtnEl.disabled = true;
    };
  }
}

function hideResetButton() {
  const overlay = document.getElementById('gameOverOverlay');
  if (overlay && !gameOverActive) overlay.style.display = 'none';
  const reviveBtnEl = overlay ? overlay.querySelector('#reviveBtn') : null;
  if (reviveBtnEl) {
    reviveBtnEl.style.display = 'none';
    reviveBtnEl.disabled = false;
  }
  if (reviveBtn) reviveBtn.style.display = 'none';
}

function handleState({ snakes: s, foods: f }) {
  snakes = s;
  foods = f;
  render();
  updateScoreboard();
  if (mySnakeId && snakes[mySnakeId] && !snakes[mySnakeId].alive) {
    showResetButton();
  } else {
    hideResetButton();
  }
}

socket.on('init', init);
socket.on('state', handleState);
socket.on('gameOver', data => {
  const overlay = document.getElementById('gameOverOverlay');
  const winnerText = overlay.querySelector('#winnerText');
  winnerText.textContent = `Winner: ${data.winnerId} (${data.winnerScore} pts)`;
  overlay.style.display = 'flex';
  gameOverActive = true;
});

document.addEventListener('keydown', e => {
  const dirMap = {
    ArrowUp: { x: 0, y: -1 },
    ArrowDown: { x: 0, y: 1 },
    ArrowLeft: { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 },
    w: { x: 0, y: -1 },
    s: { x: 0, y: 1 },
    a: { x: -1, y: 0 },
    d: { x: 1, y: 0 }
  };
  const dir = dirMap[e.key];
  if (dir) {
    socket.emit('direction', dir);
    e.preventDefault();
  }
});
