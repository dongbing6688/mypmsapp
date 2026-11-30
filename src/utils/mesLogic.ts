import {
  ApprovalItem,
  ApprovalTab,
  ClaimFilterTab,
  InterruptCategoryId,
  ProcessTask,
  PunchRecord,
  TechnicianProfile,
} from '../types/mes';

export function formatDurationHMS(totalSeconds: number): {
  hours: string;
  minutes: string;
  seconds: string;
  formatted: string;
} {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  const hours = String(h).padStart(2, '0');
  const minutes = String(m).padStart(2, '0');
  const seconds = String(s).padStart(2, '0');
  return {
    hours,
    minutes,
    seconds,
    formatted: `${hours} : ${minutes} : ${seconds}`,
  };
}

export function formatDurationHM(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
}

export function getActiveElapsedSeconds(task: ProcessTask, nowMs: number): number {
  const seed = task.activeSessionSeedSeconds ?? 0;
  if (task.status !== 'running' || !task.activeSessionStartedAt) {
    return seed;
  }
  const delta = Math.max(0, Math.floor((nowMs - task.activeSessionStartedAt) / 1000));
  return seed + delta;
}

export function calculateQuotaProgress(loggedHours: number, quotaHours: number): {
  percent: number;
  clampedPercent: number;
  isOverQuota: boolean;
} {
  if (quotaHours <= 0) {
    return { percent: 0, clampedPercent: 0, isOverQuota: false };
  }
  const raw = (loggedHours / quotaHours) * 100;
  const rounded = Math.round(raw * 10) / 10;
  return {
    percent: rounded,
    clampedPercent: Math.min(100, Math.max(0, rounded)),
    isOverQuota: raw > 100,
  };
}

export function canClaimProcess(
  task: ProcessTask,
  userRole: string
): { allowed: boolean; reason?: string } {
  if (!task.kitPassed || task.status === 'locked') {
    return {
      allowed: false,
      reason: task.kitMessage || '前置工序未齐套通过，暂不可申领',
    };
  }
  if (task.status !== 'available') {
    return {
      allowed: false,
      reason: '该工序已被认领或已完成',
    };
  }
  if (!task.isCrossRole && task.requiredRole !== userRole) {
    return {
      allowed: false,
      reason: `需要「${task.requiredRole}」岗位资质`,
    };
  }
  return { allowed: true };
}

export function filterClaimableTasks(
  tasks: ProcessTask[],
  filterTab: ClaimFilterTab,
  userRole: string,
  projectFilterCode?: string | null
): ProcessTask[] {
  const pool = tasks.filter(
    (t) => t.status === 'available' || t.status === 'locked'
  );

  const byProject = projectFilterCode
    ? pool.filter((t) => t.projectShortCode === projectFilterCode)
    : pool;

  if (filterTab === 'role_match') {
    return byProject.filter(
      (t) => t.status === 'available' && !t.isCrossRole && t.requiredRole === userRole
    );
  }
  if (filterTab === 'cross_role') {
    return byProject.filter((t) => t.isCrossRole || t.requiredRole !== userRole);
  }
  return byProject;
}

export function claimProcessTask(
  tasks: ProcessTask[],
  taskId: string,
  assignedAtLabel: string
): ProcessTask[] {
  return tasks.map((t) => {
    if (t.id !== taskId) return t;
    if (!t.kitPassed || t.status !== 'available') return t;
    return {
      ...t,
      status: 'pending_start',
      assignedAt: assignedAtLabel,
    };
  });
}

function formatClockTime(nowMs: number): string {
  const d = new Date(nowMs);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function startTaskWork(
  tasks: ProcessTask[],
  taskId: string,
  nowMs: number
): ProcessTask[] {
  // Enforce single active running task: pause any other currently running task into pending_start and commit its elapsed time
  return tasks.map((t) => {
    if (t.id === taskId) {
      return {
        ...t,
        status: 'running',
        activeSessionStartedAt: nowMs,
        activeSessionSeedSeconds: t.activeSessionSeedSeconds ?? 0,
      };
    }
    if (t.status === 'running') {
      const elapsedSec = getActiveElapsedSeconds(t, nowMs);
      const addedHours = Math.round((elapsedSec / 3600) * 100) / 100;
      return {
        ...t,
        status: 'pending_start',
        loggedHours: Math.round((t.loggedHours + addedHours) * 10) / 10,
        activeSessionStartedAt: null,
        activeSessionSeedSeconds: 0,
      };
    }
    return t;
  });
}

export interface SuspendPayload {
  category: InterruptCategoryId;
  detail: string;
  expectedResumeTime: string;
}

export function validateInterruptPayload(payload: SuspendPayload): string | null {
  if (!payload.category) {
    return '请选择中断分类';
  }
  if (!payload.detail || payload.detail.trim().length < 4) {
    return '请填写不少于4个字的中断详细情况说明';
  }
  return null;
}

export function suspendTaskWithInterrupt(
  tasks: ProcessTask[],
  punchRecords: PunchRecord[],
  taskId: string,
  payload: SuspendPayload,
  nowMs: number
): { tasks: ProcessTask[]; punchRecords: PunchRecord[] } {
  const target = tasks.find((t) => t.id === taskId);
  if (!target) {
    return { tasks, punchRecords };
  }

  const elapsedSec = getActiveElapsedSeconds(target, nowMs);
  const addedHours = Math.round((elapsedSec / 3600) * 10) / 10;
  const effectiveAdded = Math.max(0.1, addedHours);
  const endClock = formatClockTime(nowMs);

  const newSession = {
    id: `his-${nowMs}`,
    dateRange: `今日 ${endClock} (中断挂起)`,
    statusLabel: '中断挂起',
    isInterrupt: true,
    summary: `原因: ${payload.detail.trim()}`,
    hours: effectiveAdded,
  };

  const nextTasks: ProcessTask[] = tasks.map((t) => {
    if (t.id !== taskId) return t;
    return {
      ...t,
      status: 'suspended',
      loggedHours: Math.round((t.loggedHours + effectiveAdded) * 10) / 10,
      activeSessionStartedAt: null,
      activeSessionSeedSeconds: 0,
      suspendReasonCategory: payload.category,
      suspendReasonDetail: payload.detail.trim(),
      expectedResumeTime: payload.expectedResumeTime,
      historySessions: [newSession, ...t.historySessions],
    };
  });

  const newPunch: PunchRecord = {
    id: `pun-${nowMs}`,
    monthKey: '2026-11',
    timeRange: `11-19 ~ ${endClock} (中断挂起)`,
    durationSeconds: Math.max(60, elapsedSec),
    taskTitle: target.title,
    projectLabel: `项目: ${target.projectShortCode} · ${target.componentName}`,
    statusText: '中断已归集',
    statusTone: 'interrupt',
  };

  return {
    tasks: nextTasks,
    punchRecords: [newPunch, ...punchRecords],
  };
}

export function finishWorkSession(
  tasks: ProcessTask[],
  punchRecords: PunchRecord[],
  taskId: string,
  nowMs: number
): { tasks: ProcessTask[]; punchRecords: PunchRecord[] } {
  const target = tasks.find((t) => t.id === taskId);
  if (!target) return { tasks, punchRecords };

  const elapsedSec = getActiveElapsedSeconds(target, nowMs);
  const addedHours = Math.max(0.1, Math.round((elapsedSec / 3600) * 10) / 10);
  const endClock = formatClockTime(nowMs);

  const newSession = {
    id: `his-${nowMs}`,
    dateRange: `今日 ~ ${endClock}`,
    statusLabel: '正常',
    isInterrupt: false,
    summary: `${target.title} 阶段作业打卡完成`,
    hours: addedHours,
  };

  const nextTasks: ProcessTask[] = tasks.map((t) => {
    if (t.id !== taskId) return t;
    return {
      ...t,
      status: 'pending_start',
      loggedHours: Math.round((t.loggedHours + addedHours) * 10) / 10,
      activeSessionStartedAt: null,
      activeSessionSeedSeconds: 0,
      historySessions: [newSession, ...t.historySessions],
    };
  });

  const newPunch: PunchRecord = {
    id: `pun-${nowMs}`,
    monthKey: '2026-11',
    timeRange: `11-19 ~ ${endClock}`,
    durationSeconds: Math.max(60, elapsedSec),
    taskTitle: target.title,
    projectLabel: `项目: ${target.projectShortCode} · ${target.componentName}`,
    statusText: '已完工打卡',
    statusTone: 'done',
  };

  return {
    tasks: nextTasks,
    punchRecords: [newPunch, ...punchRecords],
  };
}

export function submitTaskForDoubleReview(
  tasks: ProcessTask[],
  punchRecords: PunchRecord[],
  taskId: string,
  nowMs: number
): { tasks: ProcessTask[]; punchRecords: PunchRecord[] } {
  const target = tasks.find((t) => t.id === taskId);
  if (!target) return { tasks, punchRecords };

  const elapsedSec =
    target.status === 'running' ? getActiveElapsedSeconds(target, nowMs) : 0;
  const addedHours =
    elapsedSec > 0 ? Math.max(0.1, Math.round((elapsedSec / 3600) * 10) / 10) : 0;
  const endClock = formatClockTime(nowMs);

  const nextTasks: ProcessTask[] = tasks.map((t) => {
    if (t.id !== taskId) return t;
    return {
      ...t,
      status: 'completed_pending_review',
      loggedHours: Math.round((t.loggedHours + addedHours) * 10) / 10,
      activeSessionStartedAt: null,
      activeSessionSeedSeconds: 0,
      historySessions:
        elapsedSec > 0
          ? [
              {
                id: `his-${nowMs}`,
                dateRange: `今日 ~ ${endClock}`,
                statusLabel: '完工待复核',
                isInterrupt: false,
                summary: '提交现场完工成果留痕，申请双人复核',
                hours: addedHours,
              },
              ...t.historySessions,
            ]
          : t.historySessions,
    };
  });

  const nextPunches =
    elapsedSec > 0
      ? [
          {
            id: `pun-${nowMs}`,
            monthKey: '2026-11',
            timeRange: `11-19 ~ ${endClock}`,
            durationSeconds: Math.max(60, elapsedSec),
            taskTitle: target.title,
            projectLabel: `项目: ${target.projectShortCode} · ${target.componentName}`,
            statusText: '已提交双人复核',
            statusTone: 'done' as const,
          },
          ...punchRecords,
        ]
      : punchRecords;

  return {
    tasks: nextTasks,
    punchRecords: nextPunches,
  };
}

export function computeMonthlySummary(
  profile: TechnicianProfile,
  tasks: ProcessTask[],
  extraCommittedHours: number
): {
  totalHours: number;
  efficiencyRate: number;
  attendanceDays: number;
  completedProcesses: number;
  dailyAverage: number;
  interruptCount: number;
} {
  const totalHours = Math.round((profile.baseMonthlyHours + extraCommittedHours) * 10) / 10;
  const efficiencyRate = Math.round((totalHours / profile.monthlyTargetHours) * 1000) / 10;
  const completedInState = tasks.filter(
    (t) => t.status === 'completed_pending_review' || t.status === 'verified'
  ).length;
  // Base seed has 3 completed/verified tasks (tsk-090, tsk-091, tsk-092) contributing to 6 total monthly completed processes
  const completedProcesses = profile.baseCompletedCount + Math.max(0, completedInState - 3);
  const dailyAverage = Math.round((totalHours / profile.baseAttendanceDays) * 10) / 10;
  const suspendedCount = tasks.filter((t) => t.status === 'suspended').length;
  return {
    totalHours,
    efficiencyRate,
    attendanceDays: profile.baseAttendanceDays,
    completedProcesses,
    dailyAverage,
    interruptCount: Math.max(1, suspendedCount),
  };
}

export function getApprovalCounts(approvals: ApprovalItem[]): {
  total: number;
  claim: number;
  review: number;
  interrupt: number;
} {
  const claim = approvals.filter((a) => a.tab === 'claim').length;
  const review = approvals.filter((a) => a.tab === 'review').length;
  const interrupt = approvals.filter((a) => a.tab === 'interrupt').length;
  return {
    total: approvals.length,
    claim,
    review,
    interrupt,
  };
}

export function filterApprovalsByTab(
  approvals: ApprovalItem[],
  tab: ApprovalTab
): ApprovalItem[] {
  return approvals.filter((a) => a.tab === tab);
}

export function validateRejectReason(reason: string): string | null {
  if (!reason || reason.trim().length < 2) {
    return '请填写不少于2个字的驳回/退回原因';
  }
  return null;
}

export function approveApprovalItem(
  approvals: ApprovalItem[],
  tasks: ProcessTask[],
  punchRecords: PunchRecord[],
  approvalId: string
): {
  approvals: ApprovalItem[];
  tasks: ProcessTask[];
  punchRecords: PunchRecord[];
} {
  const item = approvals.find((a) => a.id === approvalId);
  if (!item) {
    return { approvals, tasks, punchRecords };
  }

  const nextApprovals = approvals.filter((a) => a.id !== approvalId);

  if (item.tab === 'claim' && item.linkedTaskId) {
    const nextTasks = tasks.map((t) =>
      t.id === item.linkedTaskId && t.status === 'available'
        ? { ...t, status: 'pending_start' as const, assignedAt: '主管派工 · 刚刚' }
        : t
    );
    return { approvals: nextApprovals, tasks: nextTasks, punchRecords };
  }

  if (item.tab === 'review' && item.linkedTaskId) {
    const targetTask = tasks.find((t) => t.id === item.linkedTaskId);
    const nextTasks = tasks.map((t) =>
      t.id === item.linkedTaskId ? { ...t, status: 'verified' as const } : t
    );
    const nextPunches = targetTask
      ? punchRecords.map((p) =>
          p.taskTitle === targetTask.title
            ? {
                ...p,
                statusText: '双人复核已通过 ✓',
                statusTone: 'verified' as const,
              }
            : p
        )
      : punchRecords;
    return { approvals: nextApprovals, tasks: nextTasks, punchRecords: nextPunches };
  }

  return { approvals: nextApprovals, tasks, punchRecords };
}

export function rejectApprovalItem(
  approvals: ApprovalItem[],
  tasks: ProcessTask[],
  approvalId: string
): {
  approvals: ApprovalItem[];
  tasks: ProcessTask[];
} {
  const item = approvals.find((a) => a.id === approvalId);
  if (!item) {
    return { approvals, tasks };
  }
  const nextApprovals = approvals.filter((a) => a.id !== approvalId);
  if (item.tab === 'review' && item.linkedTaskId) {
    // Send back to pending_start for rework
    const nextTasks = tasks.map((t) =>
      t.id === item.linkedTaskId ? { ...t, status: 'pending_start' as const } : t
    );
    return { approvals: nextApprovals, tasks: nextTasks };
  }
  return { approvals: nextApprovals, tasks };
}

