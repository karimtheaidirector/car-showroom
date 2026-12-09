// WebSocket (socket.io) setup: each logged-in user joins a private "room"
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const config = require('./config');

let io = null;

function initSocket(httpServer) {
  io = new Server(httpServer, { cors: { origin: config.clientUrl.split(',') } });

  // Only users with a valid JWT can connect
  io.use((socket, next) => {
    try {
      socket.user = jwt.verify(socket.handshake.auth.token, config.jwtSecret);
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => socket.join(`user:${socket.user.id}`));
}

function emitToUser(userId, event, data) {
  if (io) io.to(`user:${userId}`).emit(event, data);
}

module.exports = { initSocket, emitToUser };
