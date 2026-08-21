require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env') });

const { validateEnv } = require('./config/validateEnv');
const { connectDatabase } = require('./config/database');
const { startScheduler } = require('./jobs/scheduler');
require('./events');
const app = require('./app');
const logger = require('./utils/logger');

async function start() {
  validateEnv();
  await connectDatabase();

  const port = process.env.PORT || 5000;
  app.listen(port, () => {
    logger.info(`FinanceAI server listening on port ${port}`);
    startScheduler();
  });
}

start().catch((err) => {
  logger.error('Server failed to start', { message: err.message, stack: err.stack });
  process.exit(1);
});
