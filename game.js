const canvas = document.getElementById("myCanvas");
const ctx = canvas.getContext("2d");

// ✔ minder blur, meer “pixel”-look
ctx.imageSmoothingEnabled = false;

// --- algemene settings ---
const ballRadius = 10;
const paddleHeight = 10;
const paddleWidth = 75;

const brickRowCount = 3;
const brickColumnCount = 5;
const brickWidth = 75;
const brickHeight = 20;
const brickPadding = 10;
const brickOffsetTop = 30;
const brickOffsetLeft = 30;

// bal physics settings
const INITIAL_BALL_SPEED = 4;         // beginsnelheid
const BALL_SPEED_UP_FACTOR = 1.05;    // elke brick-hit → 5% sneller
const MAX_BOUNCE_ANGLE = Math.PI / 3; // 60° max hoek op de paddle

// paddle settings
const PADDLE_SPEED = 6;

// --- PARTICLE SYSTEM (8-bit stijl) ---
const particles = [];
const PARTICLE_COUNT = 14;
const PARTICLE_GRAVITY = 0.15;
const PARTICLE_FRICTION = 0.92;
const PARTICLE_PIXEL_SIZE = 3;   // grootte van 1 pixelblok
const PARTICLE_GRID = 3;         // snap naar grid van 3px

function createParticles(x, y, baseColor = "#0095DD") {
  // simpel 2-kleuren “palette”
  const base = baseColor;
  const accent = "#ffffff";

  // 8 vaste richtingen: N, NE, E, SE, S, SW, W, NW
  const directions = [
    0,
    Math.PI / 4,
    Math.PI / 2,
    (3 * Math.PI) / 4,
    Math.PI,
    (5 * Math.PI) / 4,
    (3 * Math.PI) / 2,
    (7 * Math.PI) / 4,
  ];

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const angle = directions[i % directions.length];
    const speed = 1 + Math.random() * 2.2;

    particles.push({
      x,
      y,
      dx: Math.cos(angle) * speed,
      dy: Math.sin(angle) * speed - 0.5,
      size: PARTICLE_PIXEL_SIZE,
      life: 18 + Math.floor(Math.random() * 10),
      maxLife: 28,
      color: Math.random() < 0.25 ? accent : base, // soms een wit highlight-blokje
    });
  }
}

function updateAndDrawParticles() {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];

    p.life--;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }

    // simpele “8-bit” physics
    p.dy += PARTICLE_GRAVITY;
    p.dx *= PARTICLE_FRICTION;
    p.dy *= PARTICLE_FRICTION;

    p.x += p.dx;
    p.y += p.dy;

    // snap naar grid zodat alles blokkerig blijft
    const drawX = Math.round(p.x / PARTICLE_GRID) * PARTICLE_GRID;
    const drawY = Math.round(p.y / PARTICLE_GRID) * PARTICLE_GRID;

    // fade-out, maar zonder glow
    const alpha = p.life / p.maxLife;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.fillRect(drawX, drawY, p.size, p.size);
    ctx.restore();
  }
}

// --- bricks array (gedeeld door beide spelers) ---
let bricks = [];
for (let c = 0; c < brickColumnCount; c++) {
  bricks[c] = [];
  for (let r = 0; r < brickRowCount; r++) {
    bricks[c][r] = { x: 0, y: 0, status: 1 };
  }
}

let totalBricksHit = 0;

// --- spelers-setup ---
const players = {
  red: {
    color: "#ff4d4d",
    paddleX: (canvas.width / 4) - paddleWidth / 2,
    ballX: canvas.width / 4,
    ballY: canvas.height - 30,
    dx: INITIAL_BALL_SPEED,
    dy: -INITIAL_BALL_SPEED,
    rightPressed: false,
    leftPressed: false,
    score: 0,
    lives: 3
  },
  green: {
    color: "#4dff4d",
    paddleX: (canvas.width * 3 / 4) - paddleWidth / 2,
    ballX: canvas.width * 3 / 4,
    ballY: canvas.height - 30,
    dx: -INITIAL_BALL_SPEED,
    dy: -INITIAL_BALL_SPEED,
    rightPressed: false,
    leftPressed: false,
    score: 0,
    lives: 3
  }
};

function resetBricks() {
  for (let c = 0; c < brickColumnCount; c++) {
    for (let r = 0; r < brickRowCount; r++) {
      bricks[c][r].status = 1;
    }
  }
  totalBricksHit = 0;
}

function resetBall(player) {
  player.ballX = player.paddleX + paddleWidth / 2;
  player.ballY = canvas.height - paddleHeight - ballRadius - 1;

  const dir = Math.random() > 0.5 ? 1 : -1;
  player.dx = dir * INITIAL_BALL_SPEED;
  player.dy = -INITIAL_BALL_SPEED;
}

// initial reset zodat de bal netjes boven de paddle begint
resetBall(players.red);
resetBall(players.green);

// --- input handlers ---
document.addEventListener("keydown", keyDownHandler, false);
document.addEventListener("keyup", keyUpHandler, false);

function keyDownHandler(e) {
  switch (e.code) {
    // rode speler: pijltjes
    case "ArrowRight":
      players.red.rightPressed = true;
      break;
    case "ArrowLeft":
      players.red.leftPressed = true;
      break;

    // groene speler: A / D
    case "KeyD":
      players.green.rightPressed = true;
      break;
    case "KeyA":
      players.green.leftPressed = true;
      break;
  }
}

function keyUpHandler(e) {
  switch (e.code) {
    case "ArrowRight":
      players.red.rightPressed = false;
      break;
    case "ArrowLeft":
      players.red.leftPressed = false;
      break;

    case "KeyD":
      players.green.rightPressed = false;
      break;
    case "KeyA":
      players.green.leftPressed = false;
      break;
  }
}

// --- tekenfuncties ---
function drawBall(player) {
  ctx.beginPath();
  ctx.arc(player.ballX, player.ballY, ballRadius, 0, Math.PI * 2);
  ctx.fillStyle = player.color;
  ctx.fill();
  ctx.closePath();
}

function drawPaddle(player) {
  ctx.beginPath();
  ctx.rect(player.paddleX, canvas.height - paddleHeight, paddleWidth, paddleHeight);
  ctx.fillStyle = player.color;
  ctx.fill();
  ctx.closePath();
}

function drawBricks() {
  for (let c = 0; c < brickColumnCount; c++) {
    for (let r = 0; r < brickRowCount; r++) {
      if (bricks[c][r].status === 1) {
        const brickX = (c * (brickWidth + brickPadding)) + brickOffsetLeft;
        const brickY = (r * (brickHeight + brickPadding)) + brickOffsetTop;
        bricks[c][r].x = brickX;
        bricks[c][r].y = brickY;

        ctx.beginPath();
        ctx.rect(brickX, brickY, brickWidth, brickHeight);
        ctx.fillStyle = "#0095DD";
        ctx.fill();
        ctx.closePath();
      }
    }
  }
}

function drawScoresAndLives() {
  ctx.font = "14px Arial";
  ctx.fillStyle = "#f5f5f5";

  ctx.fillText(
    `Red - Score: ${players.red.score} Lives: ${players.red.lives}`,
    8,
    20
  );

  const textGreen = `Green - Score: ${players.green.score} Lives: ${players.green.lives}`;
  const textWidth = ctx.measureText(textGreen).width;
  ctx.fillText(
    textGreen,
    canvas.width - textWidth - 8,
    20
  );
}

// --- helpers voor paddle-overlap & paddle-hit ---
function paddlesOverlap() {
  return (
    players.red.paddleX < players.green.paddleX + paddleWidth &&
    players.red.paddleX + paddleWidth > players.green.paddleX
  );
}

function ballHitsPaddleX(ballX, paddleX) {
  return ballX > paddleX && ballX < paddleX + paddleWidth;
}

// --- utility: snelheid van een vector ---
function getSpeed(dx, dy) {
  return Math.sqrt(dx * dx + dy * dy);
}

// --- collision detection (bal tegen bricks) ---
function collisionDetection(player) {
  for (let c = 0; c < brickColumnCount; c++) {
    for (let r = 0; r < brickRowCount; r++) {
      const b = bricks[c][r];
      if (b.status === 1) {
        if (
          player.ballX > b.x &&
          player.ballX < b.x + brickWidth &&
          player.ballY > b.y &&
          player.ballY < b.y + brickHeight
        ) {
          b.status = 0;
          player.score++;
          totalBricksHit++;

          // center van brick → particles
          const centerX = b.x + brickWidth / 2;
          const centerY = b.y + brickHeight / 2;
          createParticles(centerX, centerY, "#0095DD");

          // eenvoudige bounce
          player.dy = -player.dy;

          // bal versnellen
          const oldSpeed = getSpeed(player.dx, player.dy) || INITIAL_BALL_SPEED;
          const newSpeed = oldSpeed * BALL_SPEED_UP_FACTOR;
          const scale = newSpeed / oldSpeed;
          player.dx *= scale;
          player.dy *= scale;

          // alle bricks weg?
          if (totalBricksHit === brickRowCount * brickColumnCount) {
            alert(
              `Gefeliciteerd! Alle bricks zijn kapot.\nRed score: ${players.red.score}\nGreen score: ${players.green.score}`
            );
            resetBricks();
            players.red.score = 0;
            players.green.score = 0;
            resetBall(players.red);
            resetBall(players.green);
          }
        }
      }
    }
  }
}

// --- game logica per speler ---
function updatePlayer(player) {
  // paddle bewegen
  if (player.rightPressed) {
    player.paddleX += PADDLE_SPEED;
  } else if (player.leftPressed) {
    player.paddleX -= PADDLE_SPEED;
  }

  // clamp paddles binnen canvas
  if (player.paddleX < 0) player.paddleX = 0;
  if (player.paddleX > canvas.width - paddleWidth) {
    player.paddleX = canvas.width - paddleWidth;
  }

  // botsing bal met zijmuren
  if (
    player.ballX + player.dx > canvas.width - ballRadius ||
    player.ballX + player.dx < ballRadius
  ) {
    player.dx = -player.dx;
  }

  // botsing met bovenkant
  if (player.ballY + player.dy < ballRadius) {
    player.dy = -player.dy;
  }
  // onderkant: paddle / leven
  else if (player.ballY + player.dy > canvas.height - ballRadius - paddleHeight) {
    const overlap = paddlesOverlap();
    let hitPaddle = false;

    let usedPaddleX = player.paddleX;

    if (overlap) {
      const hitRed = ballHitsPaddleX(player.ballX, players.red.paddleX);
      const hitGreen = ballHitsPaddleX(player.ballX, players.green.paddleX);
      if (hitRed || hitGreen) {
        hitPaddle = true;
        usedPaddleX = hitRed ? players.red.paddleX : players.green.paddleX;
      }
    } else {
      if (ballHitsPaddleX(player.ballX, player.paddleX)) {
        hitPaddle = true;
      }
    }

    if (hitPaddle) {
      // hoek op basis van raakpunt op de paddle
      const paddleCenter = usedPaddleX + paddleWidth / 2;
      const dist = (player.ballX - paddleCenter) / (paddleWidth / 2); // -1 .. 1
      const angle = dist * MAX_BOUNCE_ANGLE;

      const speed = getSpeed(player.dx, player.dy) || INITIAL_BALL_SPEED;

      player.dx = speed * Math.sin(angle);
      player.dy = -Math.abs(speed * Math.cos(angle)); // altijd omhoog

    } else {
      // gemist → leven kwijt
      player.lives--;
      if (player.lives <= 0) {
        alert(
          `Game over voor ${player.color === "#ff4d4d" ? "Red" : "Green"}!`
        );
        players.red.lives = 3;
        players.green.lives = 3;
        players.red.score = 0;
        players.green.score = 0;
        resetBricks();
        resetBall(players.red);
        resetBall(players.green);
      } else {
        resetBall(player);
      }
    }
  }

  // bal verplaatsen
  player.ballX += player.dx;
  player.ballY += player.dy;

  // bricks collision
  collisionDetection(player);
}

// --- main draw loop ---
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  drawBricks();
  drawPaddle(players.red);
  drawPaddle(players.green);
  drawBall(players.red);
  drawBall(players.green);
  drawScoresAndLives();

  // particles boven het veld tekenen
  updateAndDrawParticles();

  updatePlayer(players.red);
  updatePlayer(players.green);

  requestAnimationFrame(draw);
}

draw();
