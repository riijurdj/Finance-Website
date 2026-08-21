const { EventEmitter } = require('events');
const logger = require('../utils/logger');

class AppEventBus extends EventEmitter {
  emit(eventName, payload) {
    logger.debug('Event emitted', { eventName });
    return super.emit(eventName, payload);
  }
}

const eventBus = new AppEventBus();

module.exports = eventBus;
