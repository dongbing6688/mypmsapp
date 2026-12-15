import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPONENT_UNITS,
  DEMO_USER_ACCOUNTS,
  INITIAL_APPROVALS,
  INITIAL_PROJECTS,
  INITIAL_PUNCH_RECORDS,
  INITIAL_TASKS,
  TECHNICIAN_PROFILE,
} from '../data/seedData';
import {
  approveApprovalItem,
  authenticateUser,
  buildHandoffContext,
  buildTechnicianProfileFromUser,
  calculateQuotaProgress,
  canAccessView,
  canClaimProcess,
  canUseAiFeature,
  claimProcessTask,
  computeMonthlySummary,
  filterApprovalsByTab,
  filterClaimableTasks,
  filterTasksAndApprovalsForAiScope,
  finishWorkSession,
  formatDurationHM,
  formatDurationHMS,
  getActiveElapsedSeconds,
  getAiScopeLevel,
  getApprovalCounts,
  getDefaultViewForUser,
  getMenuItemsForUser,
  isValidInterruptCategory,
  rejectApprovalItem,
  startTaskWork,
  submitTaskForDoubleReview,
  suspendTaskWithInterrupt,
  validateInterruptPayload,
  validateRejectReason,
} from './mesLogic';

test('formatDurationHMS formats seconds into padded HH : MM : SS', () => {
  const res = formatDurationHMS(2 * 3600 + 45 * 60 + 18);
  assert.equal(res.formatted, '02 : 45 : 18');
  assert.equal(formatDurationHM(2 * 3600 + 45 * 60 + 18), '02h 45m');
});

test('calculateQuotaProgress computes accurate percentage and over-quota flag', () => {
  const p1 = calculateQuotaProgress(58.5, 64.0);
  assert.equal(p1.percent, 91.4);
  assert.equal(p1.isOverQuota, false);

  const p2 = calculateQuotaProgress(70.0, 64.0);
  assert.equal(p2.clampedPercent, 100);
  assert.equal(p2.isOverQuota, true);
});

test('canClaimProcess enforces prerequisite kit check and role matching', () => {
  const availableTask = INITIAL_TASKS.find((t) => t.id === 'tsk-101')!;
  const lockedTask = INITIAL_TASKS.find((t) => t.id === 'tsk-104')!;

  assert.equal(canClaimProcess(availableTask, '机械装配技师').allowed, true);
  assert.equal(canClaimProcess(lockedTask, '机械装配技师').allowed, false);
});

test('filterClaimableTasks segments role_match, all_released, and cross_role properly', () => {
  const roleMatch = filterClaimableTasks(INITIAL_TASKS, 'role_match', '机械装配技师');
  const allReleased = filterClaimableTasks(INITIAL_TASKS, 'all_released', '机械装配技师');
  const crossRole = filterClaimableTasks(INITIAL_TASKS, 'cross_role', '机械装配技师');

  assert.equal(roleMatch.length, 3);
  assert.equal(allReleased.length, 5);
  assert.equal(crossRole.length, 2);
});

test('claimProcessTask transitions available task to pending_start', () => {
  const updated = claimProcessTask(INITIAL_TASKS, 'tsk-101', '今日 15:00');
  const claimed = updated.find((t) => t.id === 'tsk-101')!;
  assert.equal(claimed.status, 'pending_start');
  assert.equal(claimed.assignedAt, '今日 15:00');
});

test('startTaskWork enforces single active running timer invariant', () => {
  const now = 1_700_000_000_000;
  const seeded = INITIAL_TASKS.map((t) =>
    t.id === 'tsk-081' ? { ...t, activeSessionStartedAt: now - 10_000 } : t
  );
  const next = startTaskWork(seeded, 'tsk-083', now);
  const oldRunning = next.find((t) => t.id === 'tsk-081')!;
  const newRunning = next.find((t) => t.id === 'tsk-083')!;

  assert.equal(oldRunning.status, 'pending_start');
  assert.equal(newRunning.status, 'running');
  assert.equal(newRunning.activeSessionStartedAt, now);
  assert.equal(getActiveElapsedSeconds(newRunning, now + 5000), 5);
});

test('suspendTaskWithInterrupt validates input and commits hours & punch log', () => {
  assert.ok(
    validateInterruptPayload({
      category: 'material_missing',
      detail: '短',
      expectedResumeTime: '明日 09:00',
    }) !== null
  );
  assert.equal(
    validateInterruptPayload({
      category: 'material_missing',
      detail: '缺4颗M16高强定位销钉',
      expectedResumeTime: '明日 09:00',
    }),
    null
  );

  const now = 1_700_000_000_000;
  const { tasks, punchRecords } = suspendTaskWithInterrupt(
    INITIAL_TASKS,
    INITIAL_PUNCH_RECORDS,
    'tsk-081',
    {
      category: 'material_missing',
      detail: '缺4颗M16高强定位销钉',
      expectedResumeTime: '明日 09:00',
    },
    now
  );

  const suspended = tasks.find((t) => t.id === 'tsk-081')!;
  assert.equal(suspended.status, 'suspended');
  assert.ok(suspended.loggedHours > 58.5);
  assert.equal(punchRecords.length, INITIAL_PUNCH_RECORDS.length + 1);
  assert.equal(punchRecords[0].statusTone, 'interrupt');
});

test('finishWorkSession and submitTaskForDoubleReview transition states accurately', () => {
  const now = 1_700_000_000_000;
  const finished = finishWorkSession(INITIAL_TASKS, INITIAL_PUNCH_RECORDS, 'tsk-081', now);
  const pausedTask = finished.tasks.find((t) => t.id === 'tsk-081')!;
  assert.equal(pausedTask.status, 'pending_start');
  assert.ok(pausedTask.loggedHours > 58.5);

  const reviewed = submitTaskForDoubleReview(finished.tasks, finished.punchRecords, 'tsk-081', now);
  const completedTask = reviewed.tasks.find((t) => t.id === 'tsk-081')!;
  assert.equal(completedTask.status, 'completed_pending_review');

  const summary = computeMonthlySummary(TECHNICIAN_PROFILE, reviewed.tasks, 2.8);
  assert.equal(summary.totalHours, 170.8);
  assert.equal(summary.completedProcesses, 7);
});

test('supervisor approval counts, filtering, approval, and rejection validation work accurately', () => {
  const counts = getApprovalCounts(INITIAL_APPROVALS);
  assert.equal(counts.total, 5);
  assert.equal(counts.claim, 2);
  assert.equal(counts.review, 2);
  assert.equal(counts.interrupt, 1);

  assert.equal(filterApprovalsByTab(INITIAL_APPROVALS, 'claim').length, 2);
  assert.ok(validateRejectReason('a') !== null);
  assert.equal(validateRejectReason('缺少安装垫片照片'), null);

  // Approve claim request apv-1102 -> moves tsk-101 to pending_start
  const afterClaim = approveApprovalItem(
    INITIAL_APPROVALS,
    INITIAL_TASKS,
    INITIAL_PUNCH_RECORDS,
    'apv-1102'
  );
  assert.equal(afterClaim.approvals.length, 4);
  assert.equal(
    afterClaim.tasks.find((t) => t.id === 'tsk-101')!.status,
    'pending_start'
  );

  // Approve double review apv-2019 -> marks tsk-091 verified and updates punch record
  const afterReview = approveApprovalItem(
    afterClaim.approvals,
    afterClaim.tasks,
    afterClaim.punchRecords,
    'apv-2019'
  );
  assert.equal(
    afterReview.tasks.find((t) => t.id === 'tsk-091')!.status,
    'verified'
  );
  assert.equal(
    afterReview.punchRecords.find((p) => p.id === 'pun-2')!.statusTone,
    'verified'
  );

  // Reject double review apv-2021
  const afterReject = rejectApprovalItem(
    afterReview.approvals,
    afterReview.tasks,
    'apv-2021'
  );
  assert.equal(afterReject.approvals.length, 2);
});

test('role-based mobile menus and access permissions differ cleanly per user role', () => {
  assert.equal(DEMO_USER_ACCOUNTS.length, 11);

  const employee = DEMO_USER_ACCOUNTS.find((u) => u.name === '张伟')!;
  const supervisor = DEMO_USER_ACCOUNTS.find((u) => u.name === '王建国')!;
  const projectLead = DEMO_USER_ACCOUNTS.find((u) => u.name === '周明远')!;
  const executive = DEMO_USER_ACCOUNTS.find((u) => u.name === '林正华')!;
  const admin = DEMO_USER_ACCOUNTS.find((u) => u.name === '吴涛')!;

  const empMenus = getMenuItemsForUser(employee).map((m) => m.id);
  assert.deepEqual(empMenus, ['home', 'claim', 'execution', 'profile']);
  assert.equal(getDefaultViewForUser(employee), 'home');
  assert.equal(canAccessView(employee, 'approval'), false);
  assert.equal(canAccessView(employee, 'admin'), false);
  assert.equal(canAccessView(employee, 'scan'), true);

  const supMenus = getMenuItemsForUser(supervisor).map((m) => m.id);
  assert.deepEqual(supMenus, ['approval', 'home', 'execution', 'profile']);
  assert.equal(getDefaultViewForUser(supervisor), 'approval');
  assert.equal(canAccessView(supervisor, 'approval'), true);
  assert.equal(canAccessView(projectLead, 'approval'), true);

  const execMenus = getMenuItemsForUser(executive).map((m) => m.id);
  assert.deepEqual(execMenus, ['executive', 'approval', 'execution', 'profile']);
  assert.equal(getDefaultViewForUser(executive), 'executive');
  assert.equal(canAccessView(executive, 'executive'), true);
  assert.equal(canAccessView(executive, 'admin'), false);

  const adminMenus = getMenuItemsForUser(admin).map((m) => m.id);
  assert.deepEqual(adminMenus, ['admin', 'approval', 'claim', 'profile']);
  assert.equal(getDefaultViewForUser(admin), 'admin');
  assert.equal(canAccessView(admin, 'admin'), true);

  const techProfile = buildTechnicianProfileFromUser(employee, TECHNICIAN_PROFILE);
  assert.equal(techProfile.name, '张伟');
  assert.equal(techProfile.role, '机械装配技师');
});

test('authenticateUser validates empty fields, bad password, and valid accounts', () => {
  assert.ok(authenticateUser(DEMO_USER_ACCOUNTS, '', '123').error);
  assert.ok(authenticateUser(DEMO_USER_ACCOUNTS, '王建国', 'wrong').error);

  const byName = authenticateUser(DEMO_USER_ACCOUNTS, '王建国', '123');
  assert.equal(byName.user?.name, '王建国');
  assert.equal(byName.user?.roleType, 'production_supervisor');

  const byEmployeeId = authenticateUser(DEMO_USER_ACCOUNTS, 'XE-2020-IT01', '123');
  assert.equal(byEmployeeId.user?.name, '吴涛');
  assert.equal(byEmployeeId.user?.roleType, 'admin');
});

test('buildHandoffContext detects multi-round history and suspended interrupts accurately', () => {
  const hydComponent = COMPONENT_UNITS.find((c) => c.qrCode === 'COMP-2026-HYD')!;
  const hydContext = buildHandoffContext(hydComponent, INITIAL_TASKS);

  assert.equal(hydContext.hasMultiRoundOrInterrupt, true);
  assert.equal(hydContext.totalHistoryRounds, 2);
  assert.equal(hydContext.interruptedTaskCount, 1);
  assert.equal(hydContext.requestPayload.tasks.length, 4);
  const hydSuspendedTask = hydContext.requestPayload.tasks.find(
    (t) => t.taskCode === 'TSK-2026-082'
  )!;
  assert.equal(
    hydSuspendedTask.suspendReasonDetail,
    '缺2个特种定位销与试漏泵，已上报主管周明远协调。'
  );

  const l1Component = COMPONENT_UNITS.find((c) => c.qrCode === 'COMP-2026-L1')!;
  const l1Context = buildHandoffContext(l1Component, INITIAL_TASKS);
  assert.equal(l1Context.hasMultiRoundOrInterrupt, true);
  assert.equal(l1Context.totalHistoryRounds, 2);
});

test('suspendTaskWithInterrupt preserves normalized affectedComponents tags and validates categories', () => {
  assert.equal(isValidInterruptCategory('material_missing'), true);
  assert.equal(isValidInterruptCategory('unknown_cat'), false);

  const now = 1_700_000_123_000;
  const { tasks } = suspendTaskWithInterrupt(
    INITIAL_TASKS,
    INITIAL_PUNCH_RECORDS,
    'tsk-081',
    {
      category: 'material_missing',
      detail: '缺少底座固定螺栓×2及散热风扇×1，暂无法继续合盖锁紧。',
      expectedResumeTime: '明日 09:00',
      affectedComponents: ['底座螺栓×2', ' 散热风扇×1 ', ''],
    },
    now
  );

  const updated = tasks.find((t) => t.id === 'tsk-081')!;
  assert.deepEqual(updated.affectedComponents, ['底座螺栓×2', '散热风扇×1']);
  assert.ok(updated.historySessions[0].summary.includes('底座螺栓×2、散热风扇×1'));
  assert.deepEqual(updated.historySessions[0].affectedComponents, [
    '底座螺栓×2',
    '散热风扇×1',
  ]);
});

test('role-based AI scope isolates employee context from approvals and cross-project forecasts', () => {
  const employee = DEMO_USER_ACCOUNTS.find((u) => u.name === '张伟')!;
  const elecSup = DEMO_USER_ACCOUNTS.find((u) => u.name === '陈志强')!;
  const exec = DEMO_USER_ACCOUNTS.find((u) => u.name === '林正华')!;

  assert.equal(getAiScopeLevel(employee.roleType), 'personal');
  assert.equal(getAiScopeLevel(elecSup.roleType), 'department');
  assert.equal(getAiScopeLevel(exec.roleType), 'global');

  assert.equal(canUseAiFeature(employee.roleType, 'handoff'), true);
  assert.equal(canUseAiFeature(employee.roleType, 'interrupt_normalize'), true);
  assert.equal(canUseAiFeature(employee.roleType, 'timer_check'), true);
  assert.equal(canUseAiFeature(employee.roleType, 'claim_tips'), true);
  assert.equal(canUseAiFeature(employee.roleType, 'approval_assist'), false);
  assert.equal(canUseAiFeature(employee.roleType, 'workload_forecast'), false);

  assert.equal(canUseAiFeature(elecSup.roleType, 'approval_assist'), true);
  assert.equal(canUseAiFeature(exec.roleType, 'workload_forecast'), true);

  const empScope = filterTasksAndApprovalsForAiScope(
    employee,
    INITIAL_TASKS,
    INITIAL_APPROVALS,
    INITIAL_PROJECTS
  );
  assert.equal(empScope.scopedApprovals.length, 0);
  assert.ok(empScope.scopedTasks.length < INITIAL_TASKS.length);

  const execScope = filterTasksAndApprovalsForAiScope(
    exec,
    INITIAL_TASKS,
    INITIAL_APPROVALS,
    INITIAL_PROJECTS
  );
  assert.equal(execScope.scopedApprovals.length, INITIAL_APPROVALS.length);
  assert.equal(execScope.scopedTasks.length, INITIAL_TASKS.length);
});

