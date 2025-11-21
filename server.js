const express = require('express');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);
const path = require('path');
const db = require('./database');
const authRoutes = require('./routes/auth');

// Middleware
app.use(express.json());
app.use(express.static(__dirname));

// Session Setup
const sessionMiddleware = session({
    store: new SQLiteStore({ db: 'sessions.db', dir: '.' }),
    secret: 'super-secret-key-change-in-prod',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 7 * 24 * 60 * 60 * 1000 } // 1 week
});

app.use(sessionMiddleware);
app.use('/auth', authRoutes);

// Share session with Socket.io
const wrap = middleware => (socket, next) => middleware(socket.request, {}, next);
io.use(wrap(sessionMiddleware));

// Game State
let players = {}; // { socketId: { id, score, name, userId } }

io.on('connection', (socket) => {
    const session = socket.request.session;
    const userId = session.userId;
    const username = session.username || `Guest ${socket.id.substr(0, 4)}`;

    console.log(`Player connected: ${username} (${socket.id})`);

    // Initialize player
    players[socket.id] = {
        id: socket.id,
        userId: userId, // Null if guest
        score: 0,
        name: username
    };

    // Send current state
    socket.emit('init_state', players);
    socket.broadcast.emit('player_joined', players[socket.id]);

    // Handle Score Submission
    socket.on('submit_score', (data) => {
        if (players[socket.id]) {
            players[socket.id].score = data.score;

            // Persist to DB if logged in
            if (userId) {
                db.run('INSERT INTO scores (user_id, score) VALUES (?, ?)', [userId, data.score]);
            }

            // Broadcast update
            io.emit('score_update', {
                id: socket.id,
                score: data.score
            });
        }
    });

    // Handle Disconnect
    socket.on('disconnect', () => {
        console.log(`Player disconnected: ${username}`);
        delete players[socket.id];
        io.emit('player_left', socket.id);
    });
});

const PORT = process.env.PORT || 3000;
http.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
