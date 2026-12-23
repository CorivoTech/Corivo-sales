import type { Database, User, Lead, Opportunity, Activity, Meeting, Proposal, Contact, Company } from '@/types';
import { hasOrgWideView } from '@/auth/permissions';

// All scoping happens here so that "view_all" permissions are enforced consistently.
export function isWide(user: User | null): boolean {
  return hasOrgWideView(user?.role);
}

export function scopedLeads(db: Database, user: User | null): Lead[] {
  const rows = db.leads.filter((l) => !l.archived);
  if (isWide(user)) return rows;
  if (!user) return [];
  return rows.filter((l) => l.assignedTo === user.id || l.createdBy === user.id);
}

export function scopedOpportunities(db: Database, user: User | null): Opportunity[] {
  if (isWide(user)) return db.opportunities;
  if (!user) return [];
  return db.opportunities.filter((o) => o.ownerId === user.id);
}

export function scopedActivities(db: Database, user: User | null): Activity[] {
  if (isWide(user)) return db.activities;
  if (!user) return [];
  return db.activities.filter((a) => a.assignedTo === user.id || a.createdBy === user.id);
}

export function scopedMeetings(db: Database, user: User | null): Meeting[] {
  if (isWide(user)) return db.meetings;
  if (!user) return [];
  return db.meetings.filter((m) => m.participants.includes(user.id) || m.createdBy === user.id);
}

export function scopedProposals(db: Database, user: User | null): Proposal[] {
  if (isWide(user)) return db.proposals;
  if (!user) return [];
  return db.proposals.filter((p) => p.preparedBy === user.id);
}

export function scopedContacts(db: Database, user: User | null): Contact[] {
  if (isWide(user)) return db.contacts;
  if (!user) return [];
  return db.contacts.filter((c) => c.ownerId === user.id);
}

export function scopedCompanies(db: Database, user: User | null): Company[] {
  if (isWide(user)) return db.companies;
  if (!user) return [];
  return db.companies.filter((c) => c.ownerId === user.id);
}

export function scopedTargets(db: Database, user: User | null) {
  if (isWide(user)) return db.targets;
  if (!user) return [];
  return db.targets.filter((t) => t.assignedTo === user.id || t.assignedTo === `team:${user.teamId}`);
}
