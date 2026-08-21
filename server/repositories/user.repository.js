const User = require('../models/User.model');
const BaseRepository = require('./base.repository');

class UserRepository extends BaseRepository {
  constructor() {
    super(User);
  }

  // Users aren't scoped by a userId field on themselves — BaseRepository's
  // findById(userId, id) ownership check doesn't apply here, so this is a
  // plain primary-key lookup instead.
  async findByPk(id) {
    return this.Model.findById(id).lean();
  }

  async findByEmail(email) {
    return this.Model.findOne({ email: email.toLowerCase() }).lean();
  }

  async findByGoogleId(googleId) {
    return this.Model.findOne({ googleId }).lean();
  }

  async linkGoogleAccount(id, { googleId, avatar }) {
    return this.Model.findByIdAndUpdate(id, { googleId, avatar }, { new: true }).lean();
  }

  async createUser(data) {
    const doc = await this.Model.create(data);
    return doc.toObject();
  }

  async updateRefreshTokenHash(userId, refreshTokenHash) {
    return this.Model.findByIdAndUpdate(userId, { refreshTokenHash }, { new: true }).lean();
  }

  async invalidateRefreshToken(userId) {
    return this.Model.findByIdAndUpdate(userId, { refreshTokenHash: null }, { new: true }).lean();
  }

  async recordFailedLogin(userId, attempts, lockedUntil) {
    return this.Model.findByIdAndUpdate(
      userId,
      { failedLoginAttempts: attempts, lockedUntil },
      { new: true }
    ).lean();
  }

  async resetFailedLogins(userId) {
    return this.Model.findByIdAndUpdate(
      userId,
      { failedLoginAttempts: 0, lockedUntil: null },
      { new: true }
    ).lean();
  }

  async updateProfile(userId, updates) {
    return this.Model.findByIdAndUpdate(userId, { $set: updates }, { new: true, runValidators: true }).lean();
  }

  async updatePasswordHash(userId, passwordHash) {
    return this.Model.findByIdAndUpdate(userId, { passwordHash }, { new: true }).lean();
  }

  // Users aren't userId-scoped documents themselves, so this bypasses
  // BaseRepository's deleteById(userId, id) ownership-check signature.
  async deleteAccount(userId) {
    return this.Model.findByIdAndDelete(userId);
  }

  // Admin panel — see admin.service.js.
  async countByRole(role) {
    return this.Model.countDocuments({ role });
  }

  async updateRole(userId, role) {
    return this.Model.findByIdAndUpdate(userId, { role }, { new: true }).lean();
  }

  async findAllUsers() {
    return this.Model.find().sort({ createdAt: -1 }).lean();
  }
}

module.exports = new UserRepository();
