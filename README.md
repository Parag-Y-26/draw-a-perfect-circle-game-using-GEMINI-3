# Perfect Circle Challenge

A multiplayer web game where players draw circles and compete to achieve the highest circularity score.

## Features

- 🎮 Real-time multiplayer gameplay
- 🔐 User authentication (Login/Register)
- 💾 Persistent score storage with SQLite
- 📊 Live leaderboard
- 🎨 Beautiful dark theme UI
- 📱 Mobile-friendly touch support
- 🧮 Advanced circle analysis using Kasa's Method

## Tech Stack

- **Frontend**: Vanilla JavaScript, HTML5 Canvas, CSS3
- **Backend**: Node.js, Express
- **Real-time**: Socket.io
- **Database**: SQLite3
- **Authentication**: bcrypt + express-session

## Installation

1. Clone the repository:
```bash
git clone https://github.com/Parag-Y-26/draw-a-perfect-circle-game-using-GEMINI-3.git
cd draw-a-perfect-circle-game-using-GEMINI-3
```

2. Install dependencies:
```bash
npm install
```

3. Start the server:
```bash
node server.js
```

4. Open your browser and navigate to:
```
http://localhost:3000
```

## How to Play

1. Click "Login" to create an account or sign in
2. Draw a circle on the canvas using your mouse or touch
3. Release to see your circularity score
4. Compete with other players on the live leaderboard!

## Metrics

The game analyzes your circle based on:
- **Roundness**: How close your shape is to a perfect circle
- **Closure**: How well you closed the loop
- **Smoothness**: Consistency of your drawing

## License

MIT
