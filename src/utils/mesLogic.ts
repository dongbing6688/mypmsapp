import {
  ApprovalItem,
  ApprovalTab,
  AppView,
  ClaimFilterTab,
  ComponentUnit,
  InterruptCategoryId,
  ProcessTask,
  ProjectSummary,
  PunchRecord,
  RoleMenuItem,
  SupervisorProfile,
  TechnicianProfile,
  UserAccount,
  UserRoleType,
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
  affectedComponents?: string[];
}

export function isValidInterruptCategory(value: string): value is InterruptCategoryId {
  return (
    value === 'material_missing' ||
    value === 'tech_confirm' ||
    value === 'equipment_fault' ||
    value === 'task_transfer'
  );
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
  const cleanTags = (payload.affectedComponents ?? [])
    .map((tag) => tag.trim())
    .filter(Boolean);

  const newSession = {
    id: `his-${nowMs}`,
    dateRange: `今日 ${endClock} (中断挂起)`,
    statusLabel: '中断挂起',
    isInterrupt: true,
    summary:
      cleanTags.length > 0
        ? `原因: ${payload.detail.trim()}（受影响组件: ${cleanTags.join('、')}）`
        : `原因: ${payload.detail.trim()}`,
    hours: effectiveAdded,
    ...(cleanTags.length > 0 ? { affectedComponents: cleanTags } : {}),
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
      ...(cleanTags.length > 0 ? { affectedComponents: cleanTags } : {}),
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

export function getMenuItemsForUser(user: UserAccount): RoleMenuItem[] {
  switch (user.roleType) {
    case 'employee':
      return [
        {
          id: 'home',
          label: '首页/扫码',
          mobileLabel: '首页/扫码',
          description: '组件扫码入项与在制项目入口',
        },
        {
          id: 'claim',
          label: '可领工序',
          mobileLabel: '可领工序',
          description: '匹配本人资质的可申领工序池',
          badgeType: 'claimable',
        },
        {
          id: 'execution',
          label: '任务执行',
          mobileLabel: '任务执行',
          description: '现场开工计时、中断挂起与完工报工',
          badgeType: 'execution',
        },
        {
          id: 'profile',
          label: '个人工时',
          mobileLabel: '个人工时',
          description: '月度核定工时、打卡明细与资质证件',
        },
      ];

    case 'project_lead':
    case 'production_supervisor':
    case 'electrical_supervisor':
      return [
        {
          id: 'approval',
          label: '审批复核中心',
          mobileLabel: '审批复核',
          description: '工序申领审批、完工双人复核与中断调度',
          badgeType: 'approval',
        },
        {
          id: 'home',
          label: '工段工作台',
          mobileLabel: '工作台',
          description: '项目实时进度与现场扫码巡检',
        },
        {
          id: 'execution',
          label: '工序执行监控',
          mobileLabel: '工序监控',
          description: '查看与协调产线在制/挂起工序',
          badgeType: 'execution',
        },
        {
          id: 'profile',
          label: '我的绩效',
          mobileLabel: '我的绩效',
          description: '个人工时统计与班组管理概况',
        },
      ];

    case 'executive':
      return [
        {
          id: 'executive',
          label: '经营总览看板',
          mobileLabel: '经营总览',
          description: '全厂项目交付进度、工时产能与延期预警',
        },
        {
          id: 'approval',
          label: '重点事项督办',
          mobileLabel: '审批督办',
          description: '跨部门阻断异常与复核事项督办',
          badgeType: 'approval',
        },
        {
          id: 'execution',
          label: '项目工序进度',
          mobileLabel: '项目进度',
          description: '全厂在研在制项目实时任务追踪',
          badgeType: 'execution',
        },
        {
          id: 'profile',
          label: '高管个人台账',
          mobileLabel: '我的台账',
          description: '个人履职数据与切换工作视角',
        },
      ];

    case 'admin':
      return [
        {
          id: 'admin',
          label: '系统控制台',
          mobileLabel: '系统控制台',
          description: '用户角色权限矩阵、工位终端与演示数据治理',
        },
        {
          id: 'approval',
          label: '审批流审计',
          mobileLabel: '审批审计',
          description: '核查工序派工与双人复核审批流转记录',
          badgeType: 'approval',
        },
        {
          id: 'claim',
          label: '工序库台账',
          mobileLabel: '工序台账',
          description: '维护已释放标准工序与齐套检查状态',
          badgeType: 'claimable',
        },
        {
          id: 'profile',
          label: '管理员账号',
          mobileLabel: '账号设置',
          description: '系统管理员信息与账号安全日志',
        },
      ];
  }
}

export function getDefaultViewForUser(user: UserAccount): AppView {
  switch (user.roleType) {
    case 'employee':
      return 'home';
    case 'project_lead':
    case 'production_supervisor':
    case 'electrical_supervisor':
      return 'approval';
    case 'executive':
      return 'executive';
    case 'admin':
      return 'admin';
  }
}

export function canAccessView(user: UserAccount, view: AppView): boolean {
  const menuIds = new Set(getMenuItemsForUser(user).map((m) => m.id));
  if (menuIds.has(view)) return true;

  // Sub-flows reachable from allowed views
  if (view === 'scan') {
    return (
      user.roleType === 'employee' ||
      user.roleType === 'project_lead' ||
      user.roleType === 'production_supervisor' ||
      user.roleType === 'electrical_supervisor'
    );
  }
  if (view === 'timer' || view === 'interrupt') {
    return menuIds.has('execution');
  }
  return false;
}

export function buildTechnicianProfileFromUser(
  user: UserAccount,
  baseTemplate: TechnicianProfile
): TechnicianProfile {
  return {
    ...baseTemplate,
    name: user.name,
    avatarChar: user.avatarChar,
    role: user.specialtyRole,
    employeeId: user.employeeId,
    department: user.department,
    workshopRank: user.workshopRank,
    monthlyTargetHours: user.monthlyTargetHours,
    baseMonthlyHours: user.baseMonthlyHours,
    baseAttendanceDays: user.baseAttendanceDays,
    baseCompletedCount: user.baseCompletedCount,
  };
}

export function buildSupervisorProfileFromUser(
  user: UserAccount
): SupervisorProfile {
  return {
    name: user.name,
    avatarChar: user.avatarChar,
    title: user.specialtyRole,
    scope: user.scope,
  };
}

export function authenticateUser(
  accounts: UserAccount[],
  identifier: string,
  password: string
): { user?: UserAccount; error?: string } {
  const trimmedId = identifier.trim().toLowerCase();
  const trimmedPwd = password.trim();
  if (!trimmedId) {
    return { error: '请输入工号、姓名或登录账号' };
  }
  if (!trimmedPwd) {
    return { error: '请输入登录密码' };
  }
  const matched = accounts.find(
    (acc) =>
      acc.username.toLowerCase() === trimmedId ||
      acc.employeeId.toLowerCase() === trimmedId ||
      acc.name.toLowerCase() === trimmedId
  );
  if (!matched) {
    return { error: '未找到匹配的员工工号或账号' };
  }
  if (matched.password !== trimmedPwd) {
    return { error: '登录密码不正确（演示账号默认密码为 123）' };
  }
  return { user: matched };
}

export function buildHandoffContext(
  component: ComponentUnit,
  tasks: ProcessTask[]
): {
  hasMultiRoundOrInterrupt: boolean;
  totalHistoryRounds: number;
  interruptedTaskCount: number;
  contextSignature: string;
  requestPayload: {
    component: {
      qrCode: string;
      projectShortCode: string;
      projectName: string;
      componentCode: string;
      componentName: string;
      budgetQuotaHours: number;
      accumulatedHours: number;
    };
    tasks: Array<{
      taskCode: string;
      sequenceNo: string;
      title: string;
      status: ProcessTask['status'];
      requiredRole: string;
      supervisor: string;
      quotaHours: number;
      loggedHours: number;
      kitPassed: boolean;
      kitMessage: string;
      suspendReasonCategory?: InterruptCategoryId;
      suspendReasonDetail?: string;
      expectedResumeTime?: string;
      affectedComponents?: string[];
      historySessions: ProcessTask['historySessions'];
    }>;
  };
} {
  const componentTasks = tasks.filter((t) => t.componentQr === component.qrCode);
  const totalHistoryRounds = componentTasks.reduce(
    (sum, t) => sum + t.historySessions.length,
    0
  );
  const interruptedTaskCount = componentTasks.filter(
    (t) => t.status === 'suspended' || t.historySessions.some((h) => h.isInterrupt)
  ).length;
  const hasLockedOrPendingKit = componentTasks.some(
    (t) => t.status === 'locked' || !t.kitPassed
  );
  const hasMultiRoundOrInterrupt =
    interruptedTaskCount > 0 || totalHistoryRounds >= 2 || hasLockedOrPendingKit;

  const contextSignature = `${component.qrCode}::${componentTasks
    .map(
      (t) =>
        `${t.id}:${t.status}:${t.historySessions.length}:${t.suspendReasonDetail ?? ''}`
    )
    .join('|')}`;

  return {
    hasMultiRoundOrInterrupt,
    totalHistoryRounds,
    interruptedTaskCount,
    contextSignature,
    requestPayload: {
      component: {
        qrCode: component.qrCode,
        projectShortCode: component.projectShortCode,
        projectName: component.projectName,
        componentCode: component.componentCode,
        componentName: component.componentName,
        budgetQuotaHours: component.budgetQuotaHours,
        accumulatedHours: component.accumulatedHours,
      },
      tasks: componentTasks.map((t) => ({
        taskCode: t.taskCode,
        sequenceNo: t.sequenceNo,
        title: t.title,
        status: t.status,
        requiredRole: t.requiredRole,
        supervisor: t.supervisor,
        quotaHours: t.quotaHours,
        loggedHours: t.loggedHours,
        kitPassed: t.kitPassed,
        kitMessage: t.kitMessage,
        suspendReasonCategory: t.suspendReasonCategory,
        suspendReasonDetail: t.suspendReasonDetail,
        expectedResumeTime: t.expectedResumeTime,
        affectedComponents: t.affectedComponents,
        historySessions: t.historySessions,
      })),
    },
  };
}

export type AiFeatureKey =
  | 'handoff'
  | 'interrupt_normalize'
  | 'timer_check'
  | 'claim_tips'
  | 'approval_assist'
  | 'workload_forecast';

export function getAiScopeLevel(roleType: UserRoleType): 'personal' | 'department' | 'global' {
  if (roleType === 'employee') return 'personal';
  if (roleType === 'production_supervisor' || roleType === 'electrical_supervisor') {
    return 'department';
  }
  return 'global';
}

export function canUseAiFeature(
  roleType: UserRoleType,
  feature: AiFeatureKey
): boolean {
  if (roleType === 'employee') {
    return (
      feature === 'handoff' ||
      feature === 'interrupt_normalize' ||
      feature === 'timer_check' ||
      feature === 'claim_tips'
    );
  }
  return true;
}

export function filterTasksAndApprovalsForAiScope(
  user: UserAccount,
  tasks: ProcessTask[],
  approvals: ApprovalItem[],
  projects: ProjectSummary[]
): {
  scopeLevel: 'personal' | 'department' | 'global';
  scopedTasks: ProcessTask[];
  scopedApprovals: ApprovalItem[];
  scopedProjects: ProjectSummary[];
} {
  const scopeLevel = getAiScopeLevel(user.roleType);

  if (user.roleType === 'employee') {
    const scopedTasks = tasks.filter(
      (t) =>
        t.requiredRole === user.specialtyRole ||
        t.status === 'running' ||
        t.status === 'pending_start'
    );
    const projectShorts = new Set(scopedTasks.map((t) => t.projectShortCode));
    return {
      scopeLevel,
      scopedTasks,
      scopedApprovals: [],
      scopedProjects: projects.filter((p) => projectShorts.has(p.shortCode)),
    };
  }

  if (user.roleType === 'electrical_supervisor') {
    const isElectricalTask = (t: ProcessTask) =>
      t.requiredRole.includes('电') ||
      t.componentCode.startsWith('AK') ||
      t.isCrossRole;
    return {
      scopeLevel,
      scopedTasks: tasks.filter(isElectricalTask),
      scopedApprovals: approvals.filter(
        (a) => a.applicantRole.includes('电') || a.title.includes('电') || a.title.includes('AK1') || a.tab === 'interrupt'
      ),
      scopedProjects: projects,
    };
  }

  if (user.roleType === 'production_supervisor') {
    const isMechTask = (t: ProcessTask) =>
      t.requiredRole.includes('机械') || t.componentCode === 'L1' || t.componentCode === 'HYD';
    return {
      scopeLevel,
      scopedTasks: tasks.filter(isMechTask),
      scopedApprovals: approvals.filter(
        (a) => !a.applicantRole.includes('高压电') || a.tab === 'interrupt'
      ),
      scopedProjects: projects,
    };
  }

  return {
    scopeLevel,
    scopedTasks: tasks,
    scopedApprovals: approvals,
    scopedProjects: projects,
  };
}
