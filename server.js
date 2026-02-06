const express = require('express');
const app = express();
const http = require('http');
const server = http.createServer(app);
const { Server } = require("socket.io");
const io = new Server(server);

app.use(express.static('public'));

let players = {};
let gameState = {
    rain: false,
    plant: { level: 0, waterCount: 0 }
};

const GROWTH_THRESHOLDS = [5, 12, 25];

io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    // 1. Send current state to the new person
    socket.emit('currentPlayers', players);
    socket.emit('worldUpdate', gameState);

    // 2. Handle Joining
    socket.on('joinGame', (data) => {
        players[socket.id] = {
            id: socket.id,
            name: data.name,
            avatar: data.avatar,
            x: 50,
            y: 70,
            sleeping: false
        };
        // Tell everyone (including self) a new player is here
        io.emit('newPlayer', players[socket.id]);
    });

    // 3. Handle Movement
    socket.on('move', (data) => {
        if (players[socket.id]) {
            players[socket.id].x = data.x;
            players[socket.id].y = data.y;
            players[socket.id].sleeping = false; 
            
            // Broadcast to OTHERS (sender moves themselves locally)
            socket.broadcast.emit('playerMoved', { id: socket.id, x: data.x, y: data.y });
        }
    });

    // 4. Handle Actions
    socket.on('action', (actionType) => {
        if (actionType === 'sleep' && players[socket.id]) {
            players[socket.id].sleeping = !players[socket.id].sleeping;
        }
        io.emit('playerAction', { id: socket.id, type: actionType });
    });

    // 5. Handle Plant
    socket.on('waterPlant', () => {
        gameState.plant.waterCount++;
        let newLevel = 0;
        if (gameState.plant.waterCount >= GROWTH_THRESHOLDS[2]) newLevel = 3;
        else if (gameState.plant.waterCount >= GROWTH_THRESHOLDS[1]) newLevel = 2;
        else if (gameState.plant.waterCount >= GROWTH_THRESHOLDS[0]) newLevel = 1;

        if (newLevel > gameState.plant.level) gameState.plant.level = newLevel;

        io.emit('plantUpdate', gameState.plant);
        io.emit('playerAction', { id: socket.id, type: 'water' });
    });

    // 6. Handle Rain
    socket.on('toggleRain', () => {
        gameState.rain = !gameState.rain;
        io.emit('weatherUpdate', gameState.rain);
    });

    // 7. Disconnect
    socket.on('disconnect', () => {
        delete players[socket.id];
        io.emit('playerDisconnected', socket.id);
    });
});

server.listen(3000, () => {
    console.log('🌸 Server running on port 3000');
});