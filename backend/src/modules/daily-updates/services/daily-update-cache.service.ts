import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../../../common/redis/redis.service';

@Injectable()
export class DailyUpdateCacheService {
  private readonly logger = new Logger(DailyUpdateCacheService.name);

  constructor(private readonly redisService: RedisService) {}

  async invalidateListCache() {
    const deletedCount = await this.invalidateCachePatterns(['cache:v2:http:GET:*/updates*']);

    this.logger.debug(`Updates list cache cleared. Deleted records: ${deletedCount}`);
  }

  async invalidateItemCache(id: string) {
    const deletedCount = await this.invalidateCachePatterns([
      `cache:v2:http:GET:*/updates/${id}*`,
      `cache:v2:http:GET:*/updates/${id}/versions*`,
    ]);

    this.logger.debug(`Update ${id} detail cache cleared. Deleted records: ${deletedCount}`);
  }

  async invalidatePolicyCache() {
    const deletedCount = await this.invalidateCachePatterns([
      'cache:v2:http:GET:*/updates/policy*',
    ]);
    this.logger.debug(`Stand-up policy cache cleared. Deleted records: ${deletedCount}`);
  }

  private async invalidateCachePatterns(patterns: string[]): Promise<number> {
    let totalDeleted = 0;

    for (const pattern of patterns) {
      try {
        totalDeleted += await this.redisService.deleteByPattern(pattern);
      } catch {
        this.logger.warn('Cache invalidation failed; entries will expire automatically.');
      }
    }

    return totalDeleted;
  }
}
