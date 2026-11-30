import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_APPROVALS,
  INITIAL_PUNCH_RECORDS,
  INITIAL_TASKS,
  TECHNICIAN_PROFILE,
} from '../data/seedData';
import {
  approveApprovalItem,
  calculateQuotaProgress,
  canClaimProcess,
  claimProcessTask,
  computeMonthlySummary,
  filterApprovalsByTab,
  filterClaimableTasks,
  finishWorkSession,
  formatDurationHM,
  formatDurationHMS,
  getActiveElapsedSeconds,
  getApprovalCounts,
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

