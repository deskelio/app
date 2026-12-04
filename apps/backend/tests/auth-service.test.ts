import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthService } from '../src/services/auth.service'

const mocks = vi.hoisted(() => ({
    manager: {},
    committed: false,
    transaction: vi.fn(),
    UserRepository: vi.fn(),
    SessionRepository: vi.fn(),
    users: { findByIdWithPasswordForUpdate: vi.fn() },
    sessions: { create: vi.fn(), deleteExpired: vi.fn() },
    publish: vi.fn()
}));

vi.mock('../src/db', () => ({ AppDataSource: { transaction: mocks.transaction } }));
vi.mock('../src/repositories/user.repository', () => ({ UserRepository: mocks.UserRepository }));
vi.mock('../src/repositories/session.repository', () => ({ SessionRepository: mocks.SessionRepository, sessionRepository: mocks.sessions }));
vi.mock('../src/services/user.service', () => ({ UserService: {} }));
vi.mock('../src/bus', () => ({ eventBus: { publish: mocks.publish } }));
vi.mock('argon2', () => ({ hash: vi.fn(async () => 'token-hash') }));
vi.mock('jsonwebtoken', () => ({ default: { sign: vi.fn(() => 'signed-token') } }));

beforeEach(() => {
    vi.clearAllMocks();

    mocks.committed = false;
    mocks.transaction.mockImplementation(async (run) => {
        const result = await run(mocks.manager);
        mocks.committed = true;
        return result;
    });

    // These mocks are called with `new`; arrow functions are not constructors.
    mocks.UserRepository.mockImplementation(class {
        findByIdWithPasswordForUpdate = mocks.users.findByIdWithPasswordForUpdate;
    });
    mocks.SessionRepository.mockImplementation(class {
        create = mocks.sessions.create;
    });

    mocks.users.findByIdWithPasswordForUpdate.mockResolvedValue({ id: 'owner', isDisabled: false, password: 'password-hash' });
    mocks.sessions.create.mockResolvedValue({});
    
    mocks.publish.mockImplementation(() => expect(mocks.committed).toBe(true));
});

describe('session issuance', () => {
    it('checks the locked user and persists the session in the same transaction', async () => {
        expect(await AuthService.generateSession('owner', null, null, 'password-hash')).toBe('signed-token');
        expect(mocks.UserRepository).toHaveBeenCalledWith(mocks.manager);
        expect(mocks.SessionRepository).toHaveBeenCalledWith(mocks.manager);
        expect(mocks.users.findByIdWithPasswordForUpdate).toHaveBeenCalledWith('owner');
        expect(mocks.sessions.create).toHaveBeenCalledWith(expect.objectContaining({ userId: 'owner', tokenHash: 'token-hash' }));
        expect(mocks.publish).toHaveBeenCalledExactlyOnceWith({ type: 'SESSIONS_CHANGED', userId: 'owner' });
    });

    it('refuses to create a session if the account was disabled concurrently', async () => {
        mocks.users.findByIdWithPasswordForUpdate.mockResolvedValue({ id: 'owner', isDisabled: true });
       
        await expect(AuthService.generateSession('owner', null, null)).rejects.toMatchObject({ statusCode: 403, message: 'USER_DISABLED' });
       
        expect(mocks.sessions.create).not.toHaveBeenCalled();
        expect(mocks.publish).not.toHaveBeenCalled();
    });

    it('refuses a login whose password changed between verification and issuance', async () => {
        await expect(AuthService.generateSession('owner', null, null, 'old-password-hash')).rejects.toMatchObject({ statusCode: 401 });
       
        expect(mocks.sessions.create).not.toHaveBeenCalled();
        expect(mocks.publish).not.toHaveBeenCalled();
    });

    it('does not publish when persistence fails', async () => {
        mocks.sessions.create.mockRejectedValue(new Error('database unavailable'));
        await expect(AuthService.generateSession('owner', null, null)).rejects.toThrow('database unavailable');
        expect(mocks.publish).not.toHaveBeenCalled();
    });

    it('delegates expiry cleanup to the session repository', async () => {
        await AuthService.removeExpiredSessions();
        expect(mocks.sessions.deleteExpired).toHaveBeenCalledOnce();
    });
});
