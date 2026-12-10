const fs = require('fs');
const path = require('path');
const winston = require('winston');

const isServerlessProduction = process.env.NODE_ENV === 'production'
  || Boolean(process.env.VERCEL);
const logsDirectory = path.resolve(__dirname, '../../logs');

const transports = [
  new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple()
    ),
  }),
];

if (!isServerlessProduction) {
  fs.mkdirSync(logsDirectory, { recursive: true });
  transports.push(
    new winston.transports.File({
      filename: path.join(logsDirectory, 'error.log'),
      level: 'error',
    }),
    new winston.transports.File({
      filename: path.join(logsDirectory, 'combined.log'),
    })
  );
}

const logger = winston.createLogger({
  level: process.env.NODE_ENV === 'production' ? 'warn' : 'debug',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.printf(({ timestamp, level, message, stack }) => {
      return stack
        ? `${timestamp} [${level.toUpperCase()}]: ${message}\n${stack}`
        : `${timestamp} [${level.toUpperCase()}]: ${message}`;
    })
  ),
  transports,
});

module.exports = logger;
