const AuditLog = require('../models/AuditLog.model');
const BaseRepository = require('./base.repository');

class AuditLogRepository extends BaseRepository {
  constructor() {
    super(AuditLog);
  }

  async deleteAllForUser(userId) {
    return this.Model.deleteMany({ userId });
  }
}

module.exports = new AuditLogRepository();
