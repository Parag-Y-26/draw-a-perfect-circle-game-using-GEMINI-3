/**
 * Perfect Circle Challenge - Multiplayer Logic
 */

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d', { alpha: false });
const overlay = document.getElementById('overlay');
const scoreDisplay = document.getElementById('score-display');
const bestScoreEl = document.getElementById('best-score');
const msgEl = document.getElementById('message');
const btnRetry = document.getElementById('btn-retry');

// Metrics Elements
const mRound = document.getElementById('m-round');
const mClose = document.getElementById('m-close');
const mSmooth = document.getElementById('m-smooth');

// Multiplayer Elements
const statusDot = document.getElementById('connection-status');
const lbList = document.getElementById('lb-list');

let points = [];
let isDrawing = false;
let bestScore = 0;
let width, height;

// Socket.io Setup
let socket;
let players = {};

try {
    socket = io();

    socket.on('connect', () => {
        statusDot.classList.add('connected');
    });

    socket.on('disconnect', () => {
        statusDot.classList.remove('connected');
    });

    socket.on('init_state', (serverPlayers) => {
        players = serverPlayers;
        updateLeaderboard();
    });

    socket.on('player_joined', (player) => {
        players[player.id] = player;
        updateLeaderboard();
    });

    socket.on('score_update', (data) => {
        if (players[data.id]) {
            players[data.id].score = data.score;
            updateLeaderboard();
        }
    });

    socket.on('player_left', (id) => {
        delete players[id];
        updateLeaderboard();
    });

} catch (e) {
    console.log("Socket.io not found, running in offline mode.");
}

// --- Auth Logic ---
const authModal = document.getElementById('auth-modal');
const authTitle = document.getElementById('auth-title');
const authUser = document.getElementById('auth-username');
const authPass = document.getElementById('auth-password');
const authError = document.getElementById('auth-error');
const btnLoginToggle = document.getElementById('btn-login-toggle');
const btnSubmitAuth = document.getElementById('btn-submit-auth');
const btnSwitchAuth = document.getElementById('btn-switch-auth');
const btnCloseAuth = document.getElementById('btn-close-auth');
const userDisplay = document.getElementById('user-display');

let isLoginMode = true;
let currentUser = null;

// Check Session
fetch('/auth/me').then(r => r.json()).then(data => {
    if (data.loggedIn) {
        setUser(data.username);
    }
});

function setUser(username) {
    currentUser = username;
    userDisplay.innerText = username;
    btnLoginToggle.innerText = "Logout";
    authModal.classList.remove('visible');
}

function clearUser() {
    currentUser = null;
    userDisplay.innerText = "Guest";
    btnLoginToggle.innerText = "Login";
}

btnLoginToggle.addEventListener('click', () => {
    if (currentUser) {
        // Logout
        fetch('/auth/logout', { method: 'POST' })
            .then(() => {
                clearUser();
                window.location.reload(); // Reload to reset socket session
            });
    } else {
        // Open Login
        isLoginMode = true;
        updateAuthUI();
        authModal.classList.add('visible');
    }
});

btnSwitchAuth.addEventListener('click', () => {
    isLoginMode = !isLoginMode;
    updateAuthUI();
});

btnCloseAuth.addEventListener('click', () => {
    authModal.classList.remove('visible');
});

function updateAuthUI() {
    authTitle.innerText = isLoginMode ? "Login" : "Register";
    btnSubmitAuth.innerText = isLoginMode ? "Login" : "Register";
    btnSwitchAuth.innerText = isLoginMode ? "Need an account?" : "Have an account?";
    authError.innerText = "";
}

btnSubmitAuth.addEventListener('click', async () => {
    const username = authUser.value;
    const password = authPass.value;
    const endpoint = isLoginMode ? '/auth/login' : '/auth/register';

    try {
        const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await res.json();

        if (data.success) {
            setUser(data.username);
            window.location.reload(); // Reload to bind socket to session
        } else {
            authError.innerText = data.error || "Authentication failed";
        }
    } catch (e) {
        authError.innerText = "Server error";
    }
});

function updateLeaderboard() {
    lbList.innerHTML = '';
    // Sort by score desc
    const sorted = Object.values(players).sort((a, b) => b.score - a.score);

    sorted.forEach(p => {
        const li = document.createElement('li');
        li.className = 'lb-item';
        if (p.id === socket.id) li.classList.add('me');
        li.innerHTML = `<span>${p.name}</span> <span>${p.score.toFixed(1)}%</span>`;
        lbList.appendChild(li);
    });
}

// --- Setup & Resize ---
function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    clearCanvas();
}
window.addEventListener('resize', resize);
resize();

function clearCanvas() {
    ctx.fillStyle = '#0a192f';
    ctx.fillRect(0, 0, width, height);

    // Center guide
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, 3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fill();
}

// --- Input Handling ---
function getPos(e) {
    if (e.touches) return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    return { x: e.clientX, y: e.clientY };
}

function startDraw(e) {
    if (e.target === btnRetry) return;
    isDrawing = true;
    points = [];
    overlay.classList.remove('visible');
    msgEl.style.opacity = 0;
    clearCanvas();

    const p = getPos(e);
    points.push({ x: p.x, y: p.y, t: Date.now() });

    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.strokeStyle = '#64ffda';
    ctx.lineWidth = 4;
}

function moveDraw(e) {
    if (!isDrawing) return;
    e.preventDefault();

    const p = getPos(e);
    const last = points[points.length - 1];
    const dist = Math.hypot(p.x - last.x, p.y - last.y);

    if (dist > 3) {
        points.push({ x: p.x, y: p.y, t: Date.now() });
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
    }
}

function endDraw() {
    if (!isDrawing) return;
    isDrawing = false;

    if (points.length < 10) {
        msgEl.innerText = "Too short!";
        msgEl.style.opacity = 0.6;
        return;
    }
    analyzeCircle();
}

// Event Listeners
canvas.addEventListener('mousedown', startDraw);
window.addEventListener('mousemove', moveDraw);
window.addEventListener('mouseup', endDraw);
canvas.addEventListener('touchstart', startDraw, { passive: false });
window.addEventListener('touchmove', moveDraw, { passive: false });
window.addEventListener('touchend', endDraw);

btnRetry.addEventListener('click', () => {
    overlay.classList.remove('visible');
    clearCanvas();
    msgEl.style.opacity = 0.6;
    msgEl.innerText = "Draw a circle...";
});

// --- Analysis Engine ---

function fitCircle(pts) {
    const n = pts.length;
    let sumX = 0, sumY = 0, sumX2 = 0, sumY2 = 0, sumXY = 0;
    let sumX3 = 0, sumY3 = 0, sumXY2 = 0, sumX2Y = 0;

    for (let p of pts) {
        const x = p.x;
        const y = p.y;
        const x2 = x * x;
        const y2 = y * y;
        sumX += x; sumY += y;
        sumX2 += x2; sumY2 += y2;
        sumXY += x * y;
        sumX3 += x * x2; sumY3 += y * y2;
        sumXY2 += x * y2; sumX2Y += x2 * y;
    }

    const C = n * sumX2 - sumX * sumX;
    const D = n * sumXY - sumX * sumY;
    const E = n * sumX3 + n * sumXY2 - (sumX2 + sumY2) * sumX;
    const G = n * sumY2 - sumY * sumY;
    const H = n * sumX2Y + n * sumY3 - (sumX2 + sumY2) * sumY;

    const a = (H * D - E * G) / (C * G - D * D);
    const b = (H * C - E * D) / (D * D - G * C);
    const c = -(a * sumX + b * sumY + sumX2 + sumY2) / n;

    const centerX = -a / 2;
    const centerY = -b / 2;
    const radius = Math.sqrt(centerX * centerX + centerY * centerY - c);

    return { x: centerX, y: centerY, r: radius };
}

function analyzeCircle() {
    const fit = fitCircle(points);

    // Metrics
    let maxDev = 0, totalDev = 0;
    let deviations = [];

    for (let p of points) {
        const d = Math.hypot(p.x - fit.x, p.y - fit.y);
        const dev = Math.abs(d - fit.r);
        deviations.push(dev);
        totalDev += dev;
        if (dev > maxDev) maxDev = dev;
    }

    const avgDev = totalDev / points.length;

    // 1. Roundness (0-100)
    let roundnessScore = Math.max(0, 100 - (avgDev / fit.r * 500));

    // 2. Closure (0-100)
    const start = points[0];
    const end = points[points.length - 1];
    const gap = Math.hypot(start.x - end.x, start.y - end.y);
    const perimeter = 2 * Math.PI * fit.r;
    let closureScore = Math.max(0, 100 - (gap / perimeter * 400));

    // 3. Smoothness (0-100) - Variance of deviations
    let variance = 0;
    for (let d of deviations) variance += (d - avgDev) ** 2;
    variance /= points.length;
    let stdDev = Math.sqrt(variance);
    let smoothnessScore = Math.max(0, 100 - (stdDev / fit.r * 800));

    // Weighted Final Score
    let finalScore = (roundnessScore * 0.6) + (closureScore * 0.25) + (smoothnessScore * 0.15);
    finalScore = Math.min(100, Math.max(0, finalScore));

    if (finalScore > bestScore) {
        bestScore = finalScore;
        bestScoreEl.innerText = bestScore.toFixed(1);
    }

    // Emit Score to Server
    if (socket && socket.connected) {
        socket.emit('submit_score', { score: finalScore });
    }

    drawResults(fit, points, deviations);

    // Update UI
    scoreDisplay.innerText = finalScore.toFixed(1) + "%";
    mRound.innerText = Math.round(roundnessScore);
    mClose.innerText = Math.round(closureScore);
    mSmooth.innerText = Math.round(smoothnessScore);

    if (finalScore >= 95) scoreDisplay.style.color = '#64ffda';
    else if (finalScore >= 80) scoreDisplay.style.color = '#ffd700';
    else scoreDisplay.style.color = '#ff6b6b';

    overlay.classList.add('visible');
}

function drawResults(fit, userPoints, deviations) {
    // Dim background
    ctx.fillStyle = 'rgba(10, 25, 47, 0.7)';
    ctx.fillRect(0, 0, width, height);

    // Perfect Circle (Ghost)
    ctx.beginPath();
    ctx.arc(fit.x, fit.y, fit.r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 10]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Center
    ctx.beginPath();
    ctx.arc(fit.x, fit.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();

    // Heatmap Path
    for (let i = 0; i < userPoints.length - 1; i++) {
        const p1 = userPoints[i];
        const p2 = userPoints[i + 1];
        const dev = deviations[i];

        // Normalize deviation for color (0 = good, >0.2*r = bad)
        let t = Math.min(1, dev / (fit.r * 0.2));

        // Cyan (good) to Coral (bad)
        const r = 100 + (255 - 100) * t;
        const g = 255 + (107 - 255) * t;
        const b = 218 + (107 - 218) * t;

        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.strokeStyle = `rgb(${r},${g},${b})`;
        ctx.lineWidth = 5;
        ctx.stroke();
    }
}
