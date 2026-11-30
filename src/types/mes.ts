export type TaskStatus =
  | 'available'
  | 'locked'
  | 'pending_start'
  | 'running'
  | 'suspended'
  | 'completed_pending_review'
  | 'verified';

export type InterruptCategoryId =
  | 'material_missing'
  | 'tech_confirm'
  | 'equipment_fault'
  | 'task_transfer';

export type AppView =
  | 'home'
  | 'scan'
  | 'claim'
  | 'execution'
  | 'timer'
  | 'interrupt'
  | 'profile'
  | 'approval';

export type ExecutionTab = 'active_or_suspended' | 'pending_start' | 'completed';
export type ClaimFilterTab = 'role_match' | 'all_released' | 'cross_role';
export type ApprovalTab = 'claim' | 'review' | 'interrupt';

export interface SupervisorProfile {
  name: string;
  avatarChar: string;
  title: string;
  scope: string;
}

export interface ApprovalItem {
  id: string;
  approvalCode: string;
  tab: ApprovalTab;
  applicantName: string;
  applicantAvatarChar: string;
  applicantAvatarColor: 'blue' | 'indigo' | 'emerald';
  applicantRole: string;
  qualificationNote: string;
  submittedAgo: string;
  title: string;
  projectLabel: string;
  quotaHours: number;
  loggedHours?: number;
  stageLabel: string;
  checkPassed: boolean;
  checkSummary: string;
  checkBadgeText: string;
  linkedTaskId?: string;
  detailNote?: string;
  photoCount?: number;
}

export interface TechnicianProfile {
  name: string;
  avatarChar: string;
  role: string;
  employeeId: string;
  department: string;
  workshopRank: string;
  certificates: {
    title: string;
    code: string;
    validUntil: string;
    verified: boolean;
  }[];
  monthlyTargetHours: number;
  baseMonthlyHours: number;
  baseAttendanceDays: number;
  baseCompletedCount: number;
}

export interface ProjectSummary {
  id: string;
  code: string;
  shortCode: string;
  name: string;
  client: string;
  stage: string;
  pm: string;
  assignedComponent: string;
  myHours: number;
  primaryProcess: string;
  actionStatus: 'go_punch' | 'pending_review';
  linkedComponentQr: string;
}

export interface ComponentUnit {
  qrCode: string;
  projectShortCode: string;
  projectName: string;
  componentCode: string;
  componentName: string;
  client: string;
  pm: string;
  budgetQuotaHours: number;
  accumulatedHours: number;
  scannedAt: string;
}

export interface PhotoEvidence {
  id: string;
  label: string;
  capturedAt: string;
  category: 'completion' | 'interrupt';
  previewColor: string;
}

export interface SessionHistoryItem {
  id: string;
  dateRange: string;
  statusLabel: string;
  isInterrupt: boolean;
  summary: string;
  hours: number;
}

export interface ProcessTask {
  id: string;
  taskCode: string;
  sequenceNo: string;
  projectCode: string;
  projectShortCode: string;
  projectName: string;
  componentCode: string;
  componentName: string;
  componentQr: string;
  title: string;
  workRequirement: string;
  sopSteps: string[];
  requiredRole: string;
  isCrossRole: boolean;
  supervisor: string;
  quotaHours: number;
  loggedHours: number;
  status: TaskStatus;
  kitPassed: boolean;
  kitMessage: string;
  expectedReleaseDate?: string;
  assignedAt?: string;
  activeSessionStartedAt?: number | null;
  activeSessionSeedSeconds?: number;
  suspendReasonCategory?: InterruptCategoryId;
  suspendReasonDetail?: string;
  expectedResumeTime?: string;
  photos: PhotoEvidence[];
  historySessions: SessionHistoryItem[];
}

export interface PunchRecord {
  id: string;
  monthKey: string;
  timeRange: string;
  durationSeconds: number;
  taskTitle: string;
  projectLabel: string;
  statusText: string;
  statusTone: 'active' | 'done' | 'verified' | 'interrupt';
}

export interface WeeklyDayHours {
  key: string;
  label: string;
  hours: number;
  isToday?: boolean;
  isHighlight?: boolean;
}

export interface InterruptCategoryOption {
  id: InterruptCategoryId;
  title: string;
  subtitle: string;
}
