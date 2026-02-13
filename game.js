// ============================================================
// SPACE BLASTER - Arcade Game
// ============================================================

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// HUD elements
const scoreDisplay = document.getElementById('scoreDisplay');
const hiScoreDisplay = document.getElementById('hiScoreDisplay');
const livesDisplay = document.getElementById('livesDisplay');
const waveDisplay = document.getElementById('waveDisplay');

// ---- Game State ----
let score = 0;
let hiScore = parseInt(localStorage.getItem('spaceBlasterHiScore')) || 0;
let lives = 3;
let wave = 1;
let gameState = 'title'; // title | playing | gameover
let starField = [];
let screenShake = 0;

// ---- Input ----
const keys = {};
window.addEventListener('keydown', (e) => {
    keys[e.key] = true;
    if (['ArrowLeft', 'ArrowRight', ' ', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
    }
});
window.addEventListener('keyup', (e) => { keys[e.key] = false; });

// ---- Player ----
const player = {
    x: 400,
    y: 540,
    width: 40,
    height: 30,
    speed: 5,
    shootCooldown: 0,
    invincible: 0,
};

// ---- Bullets ----
let playerBullets = [];
let enemyBullets = [];

// ---- Enemies ----
let enemies = [];
let enemyDirection = 1;
let enemySpeed = 1;
let enemyShootTimer = 0;

// ---- Particles ----
let particles = [];

// ---- Stars background ----
function initStars() {
    starField = [];
    for (let i = 0; i < 120; i++) {
        starField.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            speed: 0.3 + Math.random() * 1.5,
            size: Math.random() * 2,
        });
    }
}

// ============================================================
// DRAW HELPERS
// ============================================================

function drawPlayer() {
    if (player.invincible > 0 && Math.floor(player.invincible / 4) % 2 === 0) return;

    ctx.save();
    ctx.translate(player.x, player.y);

    // Ship body
    ctx.fillStyle = '#00ccff';
    ctx.beginPath();
    ctx.moveTo(0, -player.height / 2);
    ctx.lineTo(-player.width / 2, player.height / 2);
    ctx.lineTo(player.width / 2, player.height / 2);
    ctx.closePath();
    ctx.fill();

    // Cockpit
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(-6, 6);
    ctx.lineTo(6, 6);
    ctx.closePath();
    ctx.fill();

    // Engine glow
    ctx.fillStyle = '#ff6600';
    ctx.fillRect(-6, player.height / 2, 4, 4 + Math.random() * 4);
    ctx.fillRect(2, player.height / 2, 4, 4 + Math.random() * 4);

    ctx.restore();
}

function drawEnemy(enemy) {
    ctx.save();
    ctx.translate(enemy.x, enemy.y);

    const colors = ['#ff2d55', '#ff9500', '#ffcc00'];
    const color = colors[enemy.type % colors.length];
    ctx.fillStyle = color;

    // Alien body — pixel-art style
    const s = enemy.width / 10;
    // Row patterns for the alien sprite
    const rows = [
        [3, 4, 5, 6],
        [2, 3, 4, 5, 6, 7],
        [1, 2, 3, 4, 5, 6, 7, 8],
        [0, 1, 3, 4, 5, 6, 8, 9],
        [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
        [2, 4, 5, 7],
        [1, 2, 3, 7, 8],
        [2, 3, 7],
    ];

    const offsetX = -enemy.width / 2;
    const offsetY = -enemy.height / 2;

    rows.forEach((cols, row) => {
        cols.forEach((col) => {
            ctx.fillRect(offsetX + col * s, offsetY + row * s, s, s);
        });
    });

    ctx.restore();
}

function drawBullet(bullet, color) {
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.fillRect(bullet.x - 2, bullet.y - 6, 4, 12);
    ctx.shadowBlur = 0;
}

function drawParticles() {
    particles.forEach((p) => {
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size);
    });
    ctx.globalAlpha = 1;
}

function drawStars() {
    ctx.fillStyle = '#ffffff';
    starField.forEach((star) => {
        ctx.globalAlpha = 0.3 + star.speed * 0.4;
        ctx.fillRect(star.x, star.y, star.size, star.size);
    });
    ctx.globalAlpha = 1;
}

// ============================================================
// SPAWN / FACTORY
// ============================================================

function spawnWave() {
    enemies = [];
    const rows = 3 + Math.min(wave - 1, 3);
    const cols = 8 + Math.min(wave - 1, 4);
    const spacingX = 55;
    const spacingY = 45;
    const startX = (canvas.width - (cols - 1) * spacingX) / 2;
    const startY = 60;

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            enemies.push({
                x: startX + c * spacingX,
                y: startY + r * spacingY,
                width: 30,
                height: 24,
                type: r,
                alive: true,
            });
        }
    }

    enemyDirection = 1;
    enemySpeed = 1 + wave * 0.25;
    enemyShootTimer = 0;
}

function spawnExplosion(x, y, color, count) {
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1 + Math.random() * 3;
        particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 1,
            decay: 0.02 + Math.random() * 0.03,
            size: 2 + Math.random() * 3,
            color,
        });
    }
}

// ============================================================
// UPDATE LOGIC
// ============================================================

function updateStars() {
    starField.forEach((star) => {
        star.y += star.speed;
        if (star.y > canvas.height) {
            star.y = 0;
            star.x = Math.random() * canvas.width;
        }
    });
}

function updatePlayer() {
    if (keys['ArrowLeft'] || keys['a'] || keys['A']) {
        player.x = Math.max(player.width / 2, player.x - player.speed);
    }
    if (keys['ArrowRight'] || keys['d'] || keys['D']) {
        player.x = Math.min(canvas.width - player.width / 2, player.x + player.speed);
    }
    if (keys[' '] && player.shootCooldown <= 0) {
        playerBullets.push({ x: player.x, y: player.y - player.height / 2, vy: -8 });
        player.shootCooldown = 12;
    }
    if (player.shootCooldown > 0) player.shootCooldown--;
    if (player.invincible > 0) player.invincible--;
}

function updatePlayerBullets() {
    playerBullets.forEach((b) => { b.y += b.vy; });
    playerBullets = playerBullets.filter((b) => b.y > -10);
}

function updateEnemyBullets() {
    enemyBullets.forEach((b) => { b.y += b.vy; });
    enemyBullets = enemyBullets.filter((b) => b.y < canvas.height + 10);
}

function updateEnemies() {
    const aliveEnemies = enemies.filter((e) => e.alive);
    if (aliveEnemies.length === 0) {
        wave++;
        waveDisplay.textContent = wave;
        spawnWave();
        return;
    }

    // Move horizontally
    let hitEdge = false;
    aliveEnemies.forEach((e) => {
        e.x += enemyDirection * enemySpeed;
        if (e.x <= e.width / 2 + 10 || e.x >= canvas.width - e.width / 2 - 10) {
            hitEdge = true;
        }
    });

    if (hitEdge) {
        enemyDirection *= -1;
        aliveEnemies.forEach((e) => { e.y += 18; });
    }

    // Enemy shooting
    enemyShootTimer++;
    const shootInterval = Math.max(20, 60 - wave * 5);
    if (enemyShootTimer >= shootInterval) {
        enemyShootTimer = 0;
        // Pick a random alive enemy to shoot
        const shooter = aliveEnemies[Math.floor(Math.random() * aliveEnemies.length)];
        enemyBullets.push({ x: shooter.x, y: shooter.y + shooter.height / 2, vy: 3 + wave * 0.3 });
    }

    // Check if enemies reached the player row => game over
    aliveEnemies.forEach((e) => {
        if (e.y + e.height / 2 >= player.y - player.height / 2) {
            lives = 0;
            triggerGameOver();
        }
    });
}

function updateParticles() {
    particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.life -= p.decay;
    });
    particles = particles.filter((p) => p.life > 0);
}

// ============================================================
// COLLISION DETECTION
// ============================================================

function checkCollisions() {
    // Player bullets vs enemies
    playerBullets.forEach((b) => {
        enemies.forEach((e) => {
            if (!e.alive) return;
            if (
                b.x > e.x - e.width / 2 &&
                b.x < e.x + e.width / 2 &&
                b.y > e.y - e.height / 2 &&
                b.y < e.y + e.height / 2
            ) {
                e.alive = false;
                b.y = -100; // mark for removal
                const points = (3 - e.type) * 10 + 10;
                score += points;
                scoreDisplay.textContent = score;
                if (score > hiScore) {
                    hiScore = score;
                    hiScoreDisplay.textContent = hiScore;
                    localStorage.setItem('spaceBlasterHiScore', hiScore);
                }
                const colors = ['#ff2d55', '#ff9500', '#ffcc00'];
                spawnExplosion(e.x, e.y, colors[e.type % colors.length], 15);
                screenShake = 4;
            }
        });
    });

    // Enemy bullets vs player
    if (player.invincible <= 0) {
        enemyBullets.forEach((b) => {
            if (
                b.x > player.x - player.width / 2 &&
                b.x < player.x + player.width / 2 &&
                b.y > player.y - player.height / 2 &&
                b.y < player.y + player.height / 2
            ) {
                b.y = canvas.height + 100;
                lives--;
                livesDisplay.textContent = lives;
                spawnExplosion(player.x, player.y, '#00ccff', 20);
                screenShake = 8;

                if (lives <= 0) {
                    triggerGameOver();
                } else {
                    player.invincible = 90; // 1.5s at 60fps
                }
            }
        });
    }
}

// ============================================================
// GAME STATE TRANSITIONS
// ============================================================

function triggerGameOver() {
    gameState = 'gameover';
    spawnExplosion(player.x, player.y, '#00ccff', 40);
    spawnExplosion(player.x, player.y, '#ffffff', 20);
}

function resetGame() {
    score = 0;
    lives = 3;
    wave = 1;
    player.x = 400;
    player.y = 540;
    player.invincible = 0;
    player.shootCooldown = 0;
    playerBullets = [];
    enemyBullets = [];
    particles = [];
    screenShake = 0;

    scoreDisplay.textContent = 0;
    livesDisplay.textContent = 3;
    waveDisplay.textContent = 1;
    hiScoreDisplay.textContent = hiScore;

    spawnWave();
    gameState = 'playing';
}

// ============================================================
// SCREEN RENDERERS
// ============================================================

function drawTitleScreen() {
    // Title
    ctx.fillStyle = '#00ccff';
    ctx.font = '36px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.shadowColor = '#00ccff';
    ctx.shadowBlur = 20;
    ctx.fillText('SPACE', canvas.width / 2, 200);
    ctx.fillStyle = '#ff2d55';
    ctx.shadowColor = '#ff2d55';
    ctx.fillText('BLASTER', canvas.width / 2, 250);
    ctx.shadowBlur = 0;

    // Blinking prompt
    if (Math.floor(Date.now() / 500) % 2 === 0) {
        ctx.fillStyle = '#ffffff';
        ctx.font = '14px "Press Start 2P", monospace';
        ctx.fillText('PRESS ENTER TO START', canvas.width / 2, 380);
    }

    // High score
    ctx.fillStyle = '#ffcc00';
    ctx.font = '12px "Press Start 2P", monospace';
    ctx.fillText('HI-SCORE: ' + hiScore, canvas.width / 2, 440);

    // Credits
    ctx.fillStyle = '#555';
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.fillText('ARROW KEYS / A,D TO MOVE', canvas.width / 2, 500);
    ctx.fillText('SPACE TO SHOOT', canvas.width / 2, 525);
}

function drawGameOverScreen() {
    // Darken
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Game Over text
    ctx.fillStyle = '#ff2d55';
    ctx.font = '40px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.shadowColor = '#ff2d55';
    ctx.shadowBlur = 25;
    ctx.fillText('GAME OVER', canvas.width / 2, 240);
    ctx.shadowBlur = 0;

    // Final score
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px "Press Start 2P", monospace';
    ctx.fillText('SCORE: ' + score, canvas.width / 2, 310);

    // Hi-score
    if (score >= hiScore) {
        ctx.fillStyle = '#ffcc00';
        ctx.font = '14px "Press Start 2P", monospace';
        ctx.fillText('NEW HIGH SCORE!', canvas.width / 2, 350);
    }

    // Wave reached
    ctx.fillStyle = '#00ccff';
    ctx.font = '12px "Press Start 2P", monospace';
    ctx.fillText('WAVE REACHED: ' + wave, canvas.width / 2, 390);

    // Restart prompt
    if (Math.floor(Date.now() / 500) % 2 === 0) {
        ctx.fillStyle = '#ffffff';
        ctx.font = '12px "Press Start 2P", monospace';
        ctx.fillText('PRESS ENTER TO RESTART', canvas.width / 2, 460);
    }
}

// ============================================================
// MAIN GAME LOOP
// ============================================================

function gameLoop() {
    // --- Screen shake offset ---
    let shakeX = 0, shakeY = 0;
    if (screenShake > 0) {
        shakeX = (Math.random() - 0.5) * screenShake * 2;
        shakeY = (Math.random() - 0.5) * screenShake * 2;
        screenShake -= 0.5;
    }

    ctx.save();
    ctx.translate(shakeX, shakeY);

    // Clear
    ctx.fillStyle = '#0a0a1a';
    ctx.fillRect(-10, -10, canvas.width + 20, canvas.height + 20);

    // Stars always render
    updateStars();
    drawStars();

    // --- State machine ---
    if (gameState === 'title') {
        drawTitleScreen();
        if (keys['Enter']) {
            resetGame();
        }
    } else if (gameState === 'playing') {
        updatePlayer();
        updatePlayerBullets();
        updateEnemyBullets();
        updateEnemies();
        updateParticles();
        checkCollisions();

        // Draw everything
        enemies.forEach((e) => { if (e.alive) drawEnemy(e); });
        playerBullets.forEach((b) => drawBullet(b, '#00ff66'));
        enemyBullets.forEach((b) => drawBullet(b, '#ff2d55'));
        drawPlayer();
        drawParticles();
    } else if (gameState === 'gameover') {
        // Keep drawing the frozen scene
        enemies.forEach((e) => { if (e.alive) drawEnemy(e); });
        enemyBullets.forEach((b) => drawBullet(b, '#ff2d55'));
        updateParticles();
        drawParticles();

        drawGameOverScreen();
        if (keys['Enter']) {
            resetGame();
        }
    }

    ctx.restore();
    requestAnimationFrame(gameLoop);
}

// ============================================================
// INIT
// ============================================================

hiScoreDisplay.textContent = hiScore;
initStars();
gameLoop();
