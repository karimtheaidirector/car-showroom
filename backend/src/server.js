// Starts the server (app.js only builds the app, so tests can use it without a port)
const http = require('http');
const config = require('./config');
const app = require('./app');
const { initSocket } = require('./socket');
const { startJobs } = require('./jobs');

if (!config.jwtSecret) throw new Error('JWT_SECRET is missing. Add it to .env');

const server = http.createServer(app);
initSocket(server);
startJobs();

server.listen(config.port, () => console.log(`API running on port ${config.port}`));
