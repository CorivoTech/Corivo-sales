import type { Database, User } from '@/types';
import { campaignPerformance } from './analytics';

// Campaign performance enriched with the campaign id for UI lookups.
export function scopedCampaignPerformance(db: Database, _user: User | null) {
  return campaignPerformance(db).map((row) => ({
    ...row,
    id: db.campaigns.find((c) => c.name === row.name)?.id ?? '',
  }));
}
