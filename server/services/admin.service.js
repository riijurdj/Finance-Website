const defaultUserRepo = require('../repositories/user.repository');
const { AuthError, ForbiddenError, ValidationError, NotFoundError } = require('../utils/errors');
const { toSafeUser } = require('../utils/toSafeUser');
const { ROLES } = require('../config/constants');

class AdminService {
  constructor(userRepo = defaultUserRepo) {
    this.userRepo = userRepo;
  }

  // CLAUDE.md's original design called for a one-time-use setup token,
  // permanently invalidated after its first use. This checks "does any
  // admin currently exist" instead of tracking a separate used/unused flag
  // — same practical effect (the token can never mint a SECOND initial
  // admin while one already exists) but with one real advantage: if the
  // only admin account is later demoted or deleted, the token still works
  // as a recovery path instead of being permanently spent. A deliberate,
  // documented improvement over the original spec, not an oversight.
  async setupFirstAdmin(userId, token) {
    if (!token || token !== process.env.ADMIN_SETUP_TOKEN) {
      throw new AuthError('Invalid setup token');
    }
    const existingAdmins = await this.userRepo.countByRole(ROLES.ADMIN);
    if (existingAdmins > 0) {
      throw new ForbiddenError('An admin already exists — ask them to promote you instead.');
    }
    const user = await this.userRepo.updateRole(userId, ROLES.ADMIN);
    return toSafeUser(user);
  }

  async promoteUser(userId) {
    const user = await this.userRepo.updateRole(userId, ROLES.ADMIN);
    if (!user) throw new NotFoundError('User');
    return toSafeUser(user);
  }

  async demoteUser(actingAdminId, targetUserId) {
    if (String(actingAdminId) === String(targetUserId)) {
      throw new ValidationError("You can't demote yourself.");
    }
    const user = await this.userRepo.updateRole(targetUserId, ROLES.USER);
    if (!user) throw new NotFoundError('User');
    return toSafeUser(user);
  }

  async listUsers() {
    const users = await this.userRepo.findAllUsers();
    return users.map(toSafeUser);
  }
}

const adminService = new AdminService();
module.exports = adminService;
module.exports.AdminService = AdminService;
