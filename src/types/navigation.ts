import { LucideIcon } from 'lucide-react';

export type UserRole =
  | 'Super Admin'
  | 'System Administrator'
  | 'System Admin'
  | 'Admin'
  | 'Sales Manager'
  | 'Manager'
  | 'Project Manager'
  | 'Tech Lead'
  | 'Tech Lead / Solutions Architect'
  | 'Lead Software Engineer'
  | 'Team Lead'
  | 'Project Lead'
  | 'Software Developer'
  | 'DevOps / AWS Cloud Engineer'
  | 'QA / Test Automation Engineer'
  | 'UI/UX Designer'
  | 'Technical Intern'
  | 'Technical Team'
  | 'Developer'
  | 'Business Analyst'
  | 'Sales Executive'
  | 'Employee';

export interface NavigationChildItem {
  id: string;
  title: string;
  path: string;
  badge?: string | number;
  roles?: UserRole[];
  permission?: string;
}

export interface NavigationItem {
  id: string;
  title: string;
  path?: string;
  icon: LucideIcon;
  badge?: string | number;
  badgeColor?: 'purple' | 'red' | 'green' | 'amber' | 'blue';
  roles?: UserRole[];
  permission?: string;
  children?: NavigationChildItem[];
}

export interface NavigationSection {
  id: string;
  sectionTitle?: string;
  roles?: UserRole[];
  items: NavigationItem[];
}

export interface UserProfile {
  name: string;
  initials: string;
  email: string;
  role: string | UserRole;
  accessRole?: string | UserRole;
  designation?: string;
  department: string;
  avatarUrl?: string;
  profilePhoto?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  time: string;
  unread: boolean;
  type: 'lead' | 'followup' | 'task' | 'requirement' | 'proposal' | 'email' | 'system';
  linkUrl?: string;
  leadId?: number;
  leadCode?: string;
  priority?: string;
  createdAt?: string;
}

export interface QuickActionItem {
  id: string;
  title: string;
  description?: string;
  icon: LucideIcon;
  actionKey: string;
  path?: string;
}
