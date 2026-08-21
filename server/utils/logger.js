const LEVELS = ['error', 'warn', 'info', 'debug'];

function log(level, message, meta = {}) {
  const entry = {
    level,
    message,
    time: new Date().toISOString(),
    ...meta,
  };
  const stream = level === 'error' ? console.error : console.log;
  stream(JSON.stringify(entry));
}

const logger = {};
LEVELS.forEach((level) => {
  logger[level] = (message, meta) => log(level, message, meta);
});

module.exports = logger;
