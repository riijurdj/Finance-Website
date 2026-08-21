module.exports = {
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/__tests__/setup/env.js'],
  testPathIgnorePatterns: ['/node_modules/', '/__tests__/setup/'],
  testTimeout: 30000, // mongodb-memory-server's first boot can be slow
};
