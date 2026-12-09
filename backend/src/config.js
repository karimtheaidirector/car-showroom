// Reads settings from the .env file (or the hosting platform's environment variables)
require('dotenv').config({ quiet: true });

module.exports = {
  port: process.env.PORT || 5000,
  jwtSecret: process.env.JWT_SECRET,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173', // allowed frontend origin(s), comma separated
};
