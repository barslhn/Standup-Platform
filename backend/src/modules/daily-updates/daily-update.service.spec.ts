import { DailyUpdateService } from './daily-update.service';
import { DailyUpdateRepository } from './daily-update.repository';
import { UserRepository } from '../users/user.repository';
import { DailyUpdateCacheService } from './services/daily-update-cache.service';
import { DailyUpdateNotificationService } from './services/daily-update-notification.service';
import { UpdateDailyUpdateSchema } from './dto/daily-update.dto';

const employee = { sub: 'employee-a', role: 'EMPLOYEE' as const, email: 'a@example.test' };
const manager = { sub: 'manager-a', role: 'MANAGER' as const, email: 'm@example.test' };
const other = { sub: 'employee-b', role: 'EMPLOYEE' as const, email: 'b@example.test' };
const id = '12345678-1234-4234-8234-123456789012';

const original = {
  id,
  userId: employee.sub,
  yesterday: 'Yesterday work',
  today: 'Original today',
  blockers: null,
  hasBlocker: false,
  status: 'ACTIVE' as const,
  date: '2026-12-18',
  createdAt: new Date(),
  updatedAt: new Date(),
  revision: 0,
};

describe('DailyUpdateService access and concurrency', () => {
  let repo: {
    findAll: jest.Mock;
    getStandupPolicy: jest.Mock;
    findById: jest.Mock;
    findVersions: jest.Mock;
    findVersionsByUpdateIds: jest.Mock;
    updateWithVersion: jest.Mock;
  };
  let cache: { invalidateListCache: jest.Mock; invalidateItemCache: jest.Mock };
  let notifications: { notifyUpdateChanged: jest.Mock; notifyManagersAboutBlocker: jest.Mock };
  let service: DailyUpdateService;

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-18T10:00:00Z'));
    repo = {
      findAll: jest.fn().mockResolvedValue([]),
      getStandupPolicy: jest
        .fn()
        .mockResolvedValue({ workingDays: [1, 2, 3, 4, 5], startTime: '09:00', endTime: '18:00' }),
      findById: jest.fn().mockResolvedValue(original),
      findVersions: jest.fn().mockResolvedValue([]),
      findVersionsByUpdateIds: jest.fn().mockResolvedValue([]),
      updateWithVersion: jest
        .fn()
        .mockResolvedValue({ ...original, today: 'New PC value', revision: 1 }),
    };
    cache = { invalidateListCache: jest.fn(), invalidateItemCache: jest.fn() };
    notifications = { notifyUpdateChanged: jest.fn(), notifyManagersAboutBlocker: jest.fn() };
    service = new DailyUpdateService(
      repo as unknown as DailyUpdateRepository,
      {} as UserRepository,
      cache as unknown as DailyUpdateCacheService,
      notifications as unknown as DailyUpdateNotificationService,
    );
  });

  afterEach(() => jest.useRealTimers());

  it('rejects a report outside the configured hours', async () => {
    jest.setSystemTime(new Date('2026-12-18T22:00:00Z'));
    await expect(
      service.update(employee.sub, id, { expectedRevision: 0, today: 'Edited' }),
    ).rejects.toThrow('Only today');
    expect(repo.updateWithVersion).not.toHaveBeenCalled();
  });

  it('filters employee list in the repository, but allows the manager to list all', async () => {
    await service.findAll(employee);
    expect(repo.findAll).toHaveBeenLastCalledWith(0, 100, { userId: employee.sub });
    await service.findAll(manager);
    expect(repo.findAll).toHaveBeenLastCalledWith(0, 100, { userId: undefined });
  });

  it('will not disclose another employee’s report or revision history', async () => {
    await expect(service.findOne(other, id)).rejects.toThrow('Update not found');
    await expect(service.findVersions(other, id)).rejects.toThrow('Update not found');
    expect(repo.findVersions).not.toHaveBeenCalled();
    await expect(service.findOne(manager, id)).resolves.toEqual(original);
    await expect(service.findOne(employee, id)).resolves.toEqual(original);
    await service.findVersionsBatch(other, [id]);
    expect(repo.findVersionsByUpdateIds).toHaveBeenCalledWith([id], other.sub);
  });

  it('rejects a stale form without writing a version or changing data', async () => {
    repo.findById.mockResolvedValue({ ...original, today: 'New PC value', revision: 1 });
    await expect(
      service.update(employee.sub, id, {
        expectedRevision: 0,
        hasBlocker: true,
        blockers: 'Blocked',
      }),
    ).rejects.toThrow('changed on another device');
    expect(repo.updateWithVersion).not.toHaveBeenCalled();
    expect(notifications.notifyUpdateChanged).not.toHaveBeenCalled();
  });

  it('handles a concurrent database writer after the initial read', async () => {
    repo.updateWithVersion.mockResolvedValue(null);
    await expect(
      service.update(employee.sub, id, { expectedRevision: 0, today: 'New PC value' }),
    ).rejects.toThrow('changed on another device');
    expect(cache.invalidateListCache).not.toHaveBeenCalled();
  });

  it('preserves unchanged fields and passes the original revision to the atomic writer', async () => {
    await service.update(employee.sub, id, { expectedRevision: 0, today: 'New PC value' });
    expect(repo.updateWithVersion).toHaveBeenCalledWith(
      id,
      original,
      {
        status: 'ACTIVE',
        yesterday: original.yesterday,
        today: 'New PC value',
        hasBlocker: false,
        blockers: null,
      },
      employee.sub,
    );
    expect(notifications.notifyUpdateChanged).toHaveBeenCalledTimes(1);
  });

  it('does not emit a second blocker alert merely because the text was edited', async () => {
    const blocked = { ...original, hasBlocker: true, blockers: 'External approval' };
    repo.findById.mockResolvedValue(blocked);
    repo.updateWithVersion.mockResolvedValue({ ...blocked, today: 'New PC value', revision: 1 });
    await service.update(employee.sub, id, { expectedRevision: 0, today: 'New PC value' });
    expect(notifications.notifyManagersAboutBlocker).not.toHaveBeenCalled();
  });

  it('requires a revision and prevents editing the date or ownership', () => {
    expect(UpdateDailyUpdateSchema.safeParse({ today: 'Edited' }).success).toBe(false);
    expect(
      UpdateDailyUpdateSchema.safeParse({ expectedRevision: 0, date: '2026-12-19' }).success,
    ).toBe(false);
    expect(
      UpdateDailyUpdateSchema.safeParse({ expectedRevision: 0, userId: 'someone' }).success,
    ).toBe(false);
    expect(
      UpdateDailyUpdateSchema.safeParse({ expectedRevision: 0, today: 'Edited' }).success,
    ).toBe(true);
  });
});
