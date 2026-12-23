import type * as React from 'react';
import {
  LayoutDashboard, UserSquare2, UsersRound, Contact, Building2, Target, GitBranch,
  ListChecks, CalendarDays, FileText, Mail, Tags, Megaphone, Goal, Users,
  Sparkles, BarChart3, ChartNoAxesCombined, Workflow, Plug, Bell, Settings,
} from 'lucide-react';
import type { Permission } from '@/types';

export interface NavItem {
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  permissions?: Permission[]; // canAny
  badge?: string;
}

export interface NavSection { title: string; items: NavItem[]; }

export const NAV_SECTIONS: NavSection[] = [
  {
    title: 'Workspace',
    items: [
      { label: 'Overview', path: '/', icon: LayoutDashboard, permissions: ['analytics:view', 'leads:view'] },
      { label: 'My Workspace', path: '/workspace', icon: UserSquare2, permissions: ['leads:view'] },
    ],
  },
  {
    title: 'Sales',
    items: [
      { label: 'Leads', path: '/leads', icon: UsersRound, permissions: ['leads:view'] },
      { label: 'Contacts', path: '/contacts', icon: Contact, permissions: ['contacts:view'] },
      { label: 'Companies', path: '/companies', icon: Building2, permissions: ['companies:view'] },
      { label: 'Opportunities', path: '/opportunities', icon: Target, permissions: ['opportunities:view'] },
      { label: 'Sales Pipeline', path: '/pipeline', icon: GitBranch, permissions: ['pipeline:view'] },
      { label: 'Activities & Follow-ups', path: '/activities', icon: ListChecks, permissions: ['activities:view'] },
      { label: 'Meetings & Calendar', path: '/meetings', icon: CalendarDays, permissions: ['meetings:view'] },
      { label: 'Proposals & Quotations', path: '/proposals', icon: FileText, permissions: ['proposals:view'] },
      { label: 'Email & Communication', path: '/communications', icon: Mail, permissions: ['communications:view'] },
    ],
  },
  {
    title: 'Growth & Management',
    items: [
      { label: 'Lead Sources', path: '/sources', icon: Tags, permissions: ['leads:view', 'sources:manage'] },
      { label: 'Campaigns', path: '/campaigns', icon: Megaphone, permissions: ['campaigns:view'] },
      { label: 'Sales Targets', path: '/targets', icon: Goal, permissions: ['targets:view'] },
      { label: 'Sales Team', path: '/team', icon: Users, permissions: ['team:view'] },
    ],
  },
  {
    title: 'Intelligence',
    items: [
      { label: 'AI Sales Assistant', path: '/ai', icon: Sparkles, permissions: ['ai:use'] },
      { label: 'Sales Analytics', path: '/analytics', icon: BarChart3, permissions: ['analytics:view'] },
      { label: 'Reports', path: '/reports', icon: ChartNoAxesCombined, permissions: ['analytics:view'] },
    ],
  },
  {
    title: 'System',
    items: [
      { label: 'Automation Centre', path: '/automation', icon: Workflow, permissions: ['automation:manage'] },
      { label: 'Integrations', path: '/integrations', icon: Plug, permissions: ['integrations:manage'] },
      { label: 'Notifications', path: '/notifications', icon: Bell, permissions: ['leads:view'] },
      { label: 'Settings', path: '/settings', icon: Settings, permissions: ['settings:manage', 'org:manage'] },
    ],
  },
];

export const ALL_NAV_ITEMS = NAV_SECTIONS.flatMap((s) => s.items);
