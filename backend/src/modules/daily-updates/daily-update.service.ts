import { Injectable } from '@nestjs/common';
import type { JwtPayload } from '../auth/strategies/jwt.strategy';
import { z } from 'zod';
import { standupClock, timeToMinutes } from './utils/standup-clock';
import { DailyUpdateRepository } from './daily-update.repository';
import {
  CreateDailyUpdateDto,
  UpdateDailyUpdateDto,
  UpdateStandupPolicyDto,
} from './dto/daily-update.dto';
import { UserRepository } from '../users/user.repository';
import {
  NotFoundException,
  AuthorizationException,
  BusinessRuleException,
  ValidationException,
} from '../../common/exceptions/app.exceptions';
import { computeTeamStats } from './helpers/team-stats.helper';
import { DailyUpdateCacheService } from './services/daily-update-cache.service';
import { DailyUpdateNotificationService } from './services/daily-update-notification.service';
import {
  groupVersionsByUpdateId,
  isValidIsoDate,
  normalizeDailyUpdatePayload,
  normalizeTeamFilter,
} from './utils/daily-update.utils';

@Injectable()
export class DailyUpdateService {
  constructor(
    private readonly repo: DailyUpdateRepository,
    private readonly userRepo: UserRepository,
    private readonly cacheService: DailyUpdateCacheService,
    private readonly notificationService: DailyUpdateNotificationService,
  ) {}

  async create(userId: string, dto: CreateDailyUpdateDto) {
    await this.assertReportWindow(dto.date);
    const existing = await this.repo.findByUserAndDate(userId, dto.date);
    if (existing) {
      throw new BusinessRuleException(
        'Already submitted an update for this date. Please edit the existing one.',
      );
    }

    let payload: CreateDailyUpdateDto = dto;

    if (dto.status === 'ON_LEAVE') {
      const previousDayUpdate = await this.repo.findLatestBeforeDate(userId, dto.date);
      const previousDayHasBlocker = Boolean(previousDayUpdate?.hasBlocker);

      payload = {
        ...dto,
        yesterday: previousDayUpdate?.today ?? '-',
        today: 'On Leave',
        hasBlocker: previousDayHasBlocker,
        blockers: previousDayHasBlocker ? (previousDayUpdate?.blockers ?? null) : null,
      };
    }

    const normalized = normalizeDailyUpdatePayload(payload);
    const update = await this.repo.create({ ...normalized, date: dto.date, userId });

    await this.cacheService.invalidateListCache();

    await this.notificationService.notifyUpdateChanged(update, 'create');
    if (update.hasBlocker) {
      await this.notificationService.notifyManagersAboutBlocker(update);
    }

    return update;
  }

  async findAll(
    user: JwtPayload,
    filters?: {
      skip?: number;
      limit?: number;
      date?: string;
      search?: string;
      team?: string;
      status?: 'ACTIVE' | 'ON_LEAVE';
    },
  ) {
    const { skip = 0, limit = 100, ...rest } = filters ?? {};
    if (
      !Number.isInteger(skip) ||
      skip < 0 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100
    ) {
      throw new ValidationException('Invalid pagination (limit must be 1–100)');
    }
    if (rest.date && !isValidIsoDate(rest.date)) throw new ValidationException('Invalid date');
    return this.repo.findAll(skip, limit, {
      ...rest,
      userId: user.role === 'MANAGER' ? undefined : user.sub,
    });
  }

  async findOne(user: JwtPayload, id: string) {
    const update = await this.repo.findById(id);
    if (!update || (user.role !== 'MANAGER' && update.userId !== user.sub)) {
      throw new NotFoundException('Update not found');
    }
    return update;
  }

  async update(userId: string, id: string, dto: UpdateDailyUpdateDto) {
    const update = await this.repo.findById(id);
    if (!update) throw new NotFoundException('Update not found');

    if (update.userId !== userId) {
      throw new AuthorizationException('You cannot edit this update');
    }

    await this.assertReportWindow(update.date);

    if (update.status === 'ON_LEAVE') {
      throw new BusinessRuleException('On Leave update cannot be edited within the same day');
    }

    if (dto.expectedRevision !== update.revision) {
      throw new BusinessRuleException(
        'This update changed on another device. Reload before editing.',
      );
    }
    let payload = dto;
    if (dto.status === 'ON_LEAVE') {
      const previous = await this.repo.findLatestBeforeDate(userId, update.date);
      payload = {
        ...dto,
        yesterday: previous?.today ?? '-',
        today: 'On Leave',
        hasBlocker: Boolean(previous?.hasBlocker),
        blockers: previous?.hasBlocker ? previous.blockers : null,
      };
    }
    const normalized = normalizeDailyUpdatePayload(payload, update);
    if (normalized.hasBlocker && (!normalized.blockers || normalized.blockers.trim().length < 3)) {
      throw new ValidationException('Blocker description is required');
    }

    const fieldsToCompare = ['status', 'yesterday', 'today', 'hasBlocker', 'blockers'];
    const isChanged = fieldsToCompare.some((field) => {
      return (
        (normalized as Record<string, unknown>)[field] !==
        (update as Record<string, unknown>)[field]
      );
    });

    if (!isChanged) {
      return update;
    }

    const updated = await this.repo.updateWithVersion(id, update, normalized, userId);
    if (!updated) {
      throw new BusinessRuleException(
        'This update changed on another device. Reload before editing.',
      );
    }

    await this.cacheService.invalidateListCache();
    await this.cacheService.invalidateItemCache(id);

    if (updated) {
      await this.notificationService.notifyUpdateChanged(updated, 'patch');
      if (updated.hasBlocker && (!update.hasBlocker || updated.blockers !== update.blockers)) {
        await this.notificationService.notifyManagersAboutBlocker(updated);
      }
    }

    return updated;
  }

  async findVersions(user: JwtPayload, id: string) {
    await this.findOne(user, id);
    return this.repo.findVersions(id);
  }

  async findVersionsBatch(user: JwtPayload, ids: string[]) {
    const uniqueIds = Array.from(new Set(ids.map((id) => id.trim()).filter(Boolean)));

    if (uniqueIds.length === 0) {
      return {} as Record<string, Awaited<ReturnType<typeof this.repo.findVersions>>[number][]>;
    }

    if (uniqueIds.length > 100 || uniqueIds.some((id) => !z.uuid().safeParse(id).success)) {
      throw new ValidationException('Invalid update IDs (maximum 100 UUIDs)');
    }
    const versions = await this.repo.findVersionsByUpdateIds(
      uniqueIds,
      user.role === 'MANAGER' ? undefined : user.sub,
    );
    return groupVersionsByUpdateId(uniqueIds, versions);
  }

  private async assertReportWindow(reportDate: string) {
    const now = standupClock();
    if (reportDate !== now.date)
      throw new BusinessRuleException('Only today’s report may be submitted or edited');
    const policy = await this.repo.getStandupPolicy();
    if (
      !policy.workingDays.includes(now.day) ||
      now.minutes < timeToMinutes(policy.startTime) ||
      now.minutes > timeToMinutes(policy.endTime)
    ) {
      throw new BusinessRuleException('Report form is closed outside the configured working hours');
    }
  }

  async getStandupPolicy() {
    return this.repo.getStandupPolicy();
  }

  async getTeamStats(date?: string, team?: string) {
    const targetDate = date ?? standupClock().date;
    if (!isValidIsoDate(targetDate)) {
      throw new ValidationException('Invalid date format. Expected YYYY-MM-DD');
    }

    const normalizedTeam = normalizeTeamFilter(team);

    const [employees, managers, updates] = await Promise.all([
      this.userRepo.findAllEmployees(normalizedTeam),
      this.userRepo.findAllManagers(normalizedTeam),
      this.repo.findStatsByDate(targetDate, normalizedTeam),
    ]);

    return computeTeamStats(targetDate, normalizedTeam, { employees, managers, updates });
  }

  async updateStandupPolicy(dto: UpdateStandupPolicyDto) {
    const updatedPolicy = await this.repo.updateStandupPolicy({
      workingDays: dto.workingDays,
      startTime: dto.startTime,
      endTime: dto.endTime,
      lateStart: dto.lateStart,
      lateAfter: dto.lateAfter,
    });

    await this.cacheService.invalidatePolicyCache();

    return updatedPolicy;
  }
}
