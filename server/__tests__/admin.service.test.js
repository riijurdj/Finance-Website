const { AdminService } = require('../services/admin.service');

const REAL_TOKEN = 'test-setup-token-123';

function makeMocks() {
  return {
    userRepo: {
      countByRole: jest.fn(),
      updateRole: jest.fn(),
      findAllUsers: jest.fn(),
    },
  };
}

function makeService(mocks) {
  return new AdminService(mocks.userRepo);
}

describe('AdminService.setupFirstAdmin', () => {
  const originalToken = process.env.ADMIN_SETUP_TOKEN;
  beforeAll(() => { process.env.ADMIN_SETUP_TOKEN = REAL_TOKEN; });
  afterAll(() => { process.env.ADMIN_SETUP_TOKEN = originalToken; });

  it('rejects a missing or incorrect token without touching the DB', async () => {
    const mocks = makeMocks();
    const service = makeService(mocks);

    await expect(service.setupFirstAdmin('u1', 'wrong-token')).rejects.toMatchObject({ code: 'AUTH_ERROR' });
    await expect(service.setupFirstAdmin('u1', undefined)).rejects.toMatchObject({ code: 'AUTH_ERROR' });
    expect(mocks.userRepo.countByRole).not.toHaveBeenCalled();
  });

  it('rejects when an admin already exists', async () => {
    const mocks = makeMocks();
    mocks.userRepo.countByRole.mockResolvedValue(1);
    const service = makeService(mocks);

    await expect(service.setupFirstAdmin('u1', REAL_TOKEN)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(mocks.userRepo.updateRole).not.toHaveBeenCalled();
  });

  it('promotes the calling user to admin when the token is correct and no admin exists yet', async () => {
    const mocks = makeMocks();
    mocks.userRepo.countByRole.mockResolvedValue(0);
    mocks.userRepo.updateRole.mockResolvedValue({ _id: 'u1', name: 'First Admin', role: 'admin', passwordHash: 'x' });
    const service = makeService(mocks);

    const result = await service.setupFirstAdmin('u1', REAL_TOKEN);

    expect(mocks.userRepo.updateRole).toHaveBeenCalledWith('u1', 'admin');
    expect(result.role).toBe('admin');
    expect(result.passwordHash).toBeUndefined(); // toSafeUser strips this
  });

  it('is usable again as a recovery path if the sole admin is later demoted (no permanent one-time flag)', async () => {
    const mocks = makeMocks();
    mocks.userRepo.countByRole.mockResolvedValue(0); // the prior admin was demoted back to 0 admins
    mocks.userRepo.updateRole.mockResolvedValue({ _id: 'u2', role: 'admin' });
    const service = makeService(mocks);

    await expect(service.setupFirstAdmin('u2', REAL_TOKEN)).resolves.toMatchObject({ role: 'admin' });
  });
});

describe('AdminService.promoteUser / demoteUser', () => {
  it('promoteUser throws NotFoundError for a nonexistent user', async () => {
    const mocks = makeMocks();
    mocks.userRepo.updateRole.mockResolvedValue(null);
    const service = makeService(mocks);

    await expect(service.promoteUser('nope')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('demoteUser refuses to let an admin demote themselves', async () => {
    const mocks = makeMocks();
    const service = makeService(mocks);

    await expect(service.demoteUser('u1', 'u1')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(mocks.userRepo.updateRole).not.toHaveBeenCalled();
  });

  it('demoteUser demotes a different user successfully', async () => {
    const mocks = makeMocks();
    mocks.userRepo.updateRole.mockResolvedValue({ _id: 'u2', role: 'user' });
    const service = makeService(mocks);

    const result = await service.demoteUser('u1', 'u2');
    expect(mocks.userRepo.updateRole).toHaveBeenCalledWith('u2', 'user');
    expect(result.role).toBe('user');
  });
});

describe('AdminService.listUsers', () => {
  it('returns every user with sensitive fields stripped', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findAllUsers.mockResolvedValue([
      { _id: 'u1', name: 'A', passwordHash: 'x', refreshTokenHash: 'y' },
      { _id: 'u2', name: 'B', passwordHash: null, refreshTokenHash: null },
    ]);
    const service = makeService(mocks);

    const users = await service.listUsers();
    expect(users).toHaveLength(2);
    expect(users[0].passwordHash).toBeUndefined();
    expect(users[0].refreshTokenHash).toBeUndefined();
  });
});
