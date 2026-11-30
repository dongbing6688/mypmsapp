import { useEffect, useState } from 'react';
import { AppShell } from './components/AppShell';
import { ClaimTasksView } from './components/ClaimTasksView';
import { HomeView } from './components/HomeView';
import { InterruptFormView } from './components/InterruptFormView';
import { ProfileStatsView } from './components/ProfileStatsView';
import { ScanResultView } from './components/ScanResultView';
import { SupervisorApprovalView } from './components/SupervisorApprovalView';
import { TaskExecutionView } from './components/TaskExecutionView';
import { TimerWorkbenchView } from './components/TimerWorkbenchView';
import {
  COMPONENT_UNITS,
  INITIAL_APPROVALS,
  INITIAL_PROJECTS,
  INITIAL_PUNCH_RECORDS,
  INITIAL_TASKS,
  INITIAL_WEEKLY_HOURS,
  SUPERVISOR_PROFILE,
  TECHNICIAN_PROFILE,
} from './data/seedData';
import {
  ApprovalItem,
  AppView,
  ExecutionTab,
  PhotoEvidence,
  ProcessTask,
  PunchRecord,
  WeeklyDayHours,
} from './types/mes';
import {
  approveApprovalItem,
  claimProcessTask,
  computeMonthlySummary,
  filterClaimableTasks,
  finishWorkSession,
  getActiveElapsedSeconds,
  getApprovalCounts,
  rejectApprovalItem,
  startTaskWork,
  submitTaskForDoubleReview,
  SuspendPayload,
  suspendTaskWithInterrupt,
} from './utils/mesLogic';

const STORAGE_KEY = 'xinen_mes_v1_state';

interface PersistedMesState {
  tasks: ProcessTask[];
  punchRecords: PunchRecord[];
  weeklyHours: WeeklyDayHours[];
  extraCommittedHours: number;
  approvals: ApprovalItem[];
}

function createInitialState(): PersistedMesState {
  const bootNow = Date.now();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedMesState>;
      if (Array.isArray(parsed.tasks) && Array.isArray(parsed.punchRecords)) {
        return {
          tasks: parsed.tasks,
          punchRecords: parsed.punchRecords,
          weeklyHours: Array.isArray(parsed.weeklyHours)
            ? parsed.weeklyHours
            : INITIAL_WEEKLY_HOURS,
          extraCommittedHours:
            typeof parsed.extraCommittedHours === 'number'
              ? parsed.extraCommittedHours
              : 0,
          approvals: Array.isArray(parsed.approvals)
            ? parsed.approvals
            : INITIAL_APPROVALS,
        };
      }
    }
  } catch {
    // Fallback to clean seed state if storage is unavailable
  }
  return {
    tasks: INITIAL_TASKS.map((t) =>
      t.status === 'running' ? { ...t, activeSessionStartedAt: bootNow } : t
    ),
    punchRecords: INITIAL_PUNCH_RECORDS,
    weeklyHours: INITIAL_WEEKLY_HOURS,
    extraCommittedHours: 0,
    approvals: INITIAL_APPROVALS,
  };
}

const VIEW_TITLES: Record<AppView, string> = {
  home: '新恩智能工程作业端',
  scan: '扫码识别结果 (APP-002)',
  claim: '可领工序与申领 (APP-101)',
  execution: '我的任务执行 (APP-201)',
  timer: '现场报工与计时台',
  interrupt: '工序中断登记 (APP-204)',
  profile: '个人工时与绩效 (APP-301)',
  approval: '主管审批中心 (APP-401)',
};

export default function App() {
  const [state, setState] = useState<PersistedMesState>(() => createInitialState());
  const [currentView, setCurrentView] = useState<AppView>('home');
  const [prevView, setPrevView] = useState<AppView>('home');
  const [executionTab, setExecutionTab] = useState<ExecutionTab>(
    'active_or_suspended'
  );
  const [selectedQr, setSelectedQr] = useState<string>('COMP-2026-L1');
  const [selectedTaskId, setSelectedTaskId] = useState<string>('tsk-081');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [toast, setToast] = useState<string | null>(null);

  // Live 1s timer tick
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Ensure each view navigation opens at the top of the viewport
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [currentView]);

  const navigateTo = (next: AppView) => {
    setPrevView(currentView);
    if (next === 'execution') {
      setExecutionTab('active_or_suspended');
    }
    setCurrentView(next);
  };

  const handleBack = () => {
    if (currentView === 'interrupt') {
      setCurrentView(prevView === 'interrupt' ? 'execution' : prevView);
      return;
    }
    if (currentView === 'timer') {
      setCurrentView('execution');
      return;
    }
    if (currentView === 'approval') {
      setCurrentView(prevView === 'profile' ? 'profile' : 'home');
      return;
    }
    if (currentView === 'scan') {
      setCurrentView('home');
      return;
    }
    setCurrentView('home');
  };

  const activeTask = state.tasks.find((t) => t.status === 'running');
  const focusTask =
    state.tasks.find((t) => t.id === selectedTaskId) ??
    activeTask ??
    state.tasks[0];

  const claimableCount = filterClaimableTasks(
    state.tasks,
    'role_match',
    TECHNICIAN_PROFILE.role
  ).length;
  const pendingOrRunningCount = state.tasks.filter(
    (t) =>
      t.status === 'running' ||
      t.status === 'suspended' ||
      t.status === 'pending_start'
  ).length;
  const pendingConfirmCount = state.tasks.filter(
    (t) =>
      t.status === 'pending_start' || t.status === 'completed_pending_review'
  ).length;
  const approvalCounts = getApprovalCounts(state.approvals);

  const monthlySummary = computeMonthlySummary(
    TECHNICIAN_PROFILE,
    state.tasks,
    state.extraCommittedHours
  );

  const handleOpenScan = (qrCode?: string) => {
    if (qrCode) {
      setSelectedQr(qrCode);
    }
    navigateTo('scan');
  };

  const handleOpenTimer = (taskId?: string) => {
    if (taskId) {
      setSelectedTaskId(taskId);
    } else if (activeTask) {
      setSelectedTaskId(activeTask.id);
    }
    navigateTo('timer');
  };

  const handleOpenInterrupt = (taskId?: string) => {
    if (taskId) {
      setSelectedTaskId(taskId);
    } else if (activeTask) {
      setSelectedTaskId(activeTask.id);
    }
    navigateTo('interrupt');
  };

  const handleClaimTask = (taskId: string) => {
    const now = new Date();
    const label = `今日 ${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    setState((prev) => ({
      ...prev,
      tasks: claimProcessTask(prev.tasks, taskId, label),
    }));
    setExecutionTab('pending_start');
    setToast('已成功申领工序并加入「我的任务执行 · 已领待开工」');
  };

  const handleStartWork = (taskId: string) => {
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      tasks: startTaskWork(prev.tasks, taskId, now),
    }));
    setSelectedTaskId(taskId);
    setExecutionTab('active_or_suspended');
    setToast('开工打卡成功，现场连续计时已启动');
  };

  const handleResumeWork = (taskId: string) => {
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      tasks: startTaskWork(prev.tasks, taskId, now),
    }));
    setSelectedTaskId(taskId);
    setExecutionTab('active_or_suspended');
    setToast('已解除挂起并恢复开工计时');
  };

  const handleSubmitInterrupt = (taskId: string, payload: SuspendPayload) => {
    const now = Date.now();
    setState((prev) => {
      const target = prev.tasks.find((t) => t.id === taskId);
      const elapsedSec = target ? getActiveElapsedSeconds(target, now) : 0;
      const addedHours = Math.max(0.1, Math.round((elapsedSec / 3600) * 10) / 10);
      const result = suspendTaskWithInterrupt(
        prev.tasks,
        prev.punchRecords,
        taskId,
        payload,
        now
      );
      return {
        ...prev,
        tasks: result.tasks,
        punchRecords: result.punchRecords,
        extraCommittedHours:
          Math.round((prev.extraCommittedHours + addedHours) * 10) / 10,
        weeklyHours: prev.weeklyHours.map((d) =>
          d.isToday
            ? { ...d, hours: Math.round((d.hours + addedHours) * 10) / 10 }
            : d
        ),
      };
    });
    setExecutionTab('active_or_suspended');
    setCurrentView('execution');
    setToast('异常中断已上报主管并归集本次有效工时');
  };

  const handleFinishSession = (taskId: string) => {
    const now = Date.now();
    setState((prev) => {
      const target = prev.tasks.find((t) => t.id === taskId);
      const elapsedSec = target ? getActiveElapsedSeconds(target, now) : 0;
      const addedHours = Math.max(0.1, Math.round((elapsedSec / 3600) * 10) / 10);
      const result = finishWorkSession(
        prev.tasks,
        prev.punchRecords,
        taskId,
        now
      );
      return {
        ...prev,
        tasks: result.tasks,
        punchRecords: result.punchRecords,
        extraCommittedHours:
          Math.round((prev.extraCommittedHours + addedHours) * 10) / 10,
        weeklyHours: prev.weeklyHours.map((d) =>
          d.isToday
            ? { ...d, hours: Math.round((d.hours + addedHours) * 10) / 10 }
            : d
        ),
      };
    });
    setToast('本次作业已结束，工时明细已写入打卡流水');
  };

  const handleSubmitDoubleReview = (taskId: string) => {
    const now = Date.now();
    setState((prev) => {
      const target = prev.tasks.find((t) => t.id === taskId);
      const elapsedSec =
        target && target.status === 'running'
          ? getActiveElapsedSeconds(target, now)
          : 0;
      const addedHours =
        elapsedSec > 0
          ? Math.max(0.1, Math.round((elapsedSec / 3600) * 10) / 10)
          : 0;
      const result = submitTaskForDoubleReview(
        prev.tasks,
        prev.punchRecords,
        taskId,
        now
      );
      return {
        ...prev,
        tasks: result.tasks,
        punchRecords: result.punchRecords,
        extraCommittedHours:
          Math.round((prev.extraCommittedHours + addedHours) * 10) / 10,
        weeklyHours:
          addedHours > 0
            ? prev.weeklyHours.map((d) =>
                d.isToday
                  ? { ...d, hours: Math.round((d.hours + addedHours) * 10) / 10 }
                  : d
              )
            : prev.weeklyHours,
      };
    });
    setExecutionTab('completed');
    setCurrentView('execution');
    setToast('已提交任务完工确认，等待双人复核');
  };

  const handleApproveItem = (approvalId: string) => {
    const target = state.approvals.find((a) => a.id === approvalId);
    setState((prev) => {
      const res = approveApprovalItem(
        prev.approvals,
        prev.tasks,
        prev.punchRecords,
        approvalId
      );
      return {
        ...prev,
        approvals: res.approvals,
        tasks: res.tasks,
        punchRecords: res.punchRecords,
      };
    });
    if (target?.tab === 'review') {
      setToast(`已通过「${target.title}」双人复核 (APP-402)`);
    } else if (target?.tab === 'interrupt') {
      setToast(`已核准「${target.title}」异常挂起并通知外协调度`);
    } else {
      setToast(`已同意派工: ${target?.applicantName ?? ''} · ${target?.title ?? ''}`);
    }
  };

  const handleRejectItem = (approvalId: string, reason: string) => {
    const target = state.approvals.find((a) => a.id === approvalId);
    setState((prev) => {
      const res = rejectApprovalItem(prev.approvals, prev.tasks, approvalId);
      return {
        ...prev,
        approvals: res.approvals,
        tasks: res.tasks,
      };
    });
    setToast(`已驳回「${target?.approvalCode ?? ''}」，意见：${reason}`);
  };

  const handleAddPhoto = (taskId: string, photo: PhotoEvidence) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId ? { ...t, photos: [...t.photos, photo] } : t
      ),
    }));
  };

  const handleRemovePhoto = (taskId: string, photoId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId
          ? { ...t, photos: t.photos.filter((p) => p.id !== photoId) }
          : t
      ),
    }));
  };

  return (
    <AppShell
      currentView={currentView}
      pageTitle={VIEW_TITLES[currentView]}
      canGoBack={currentView !== 'home'}
      onBack={handleBack}
      onNavigate={navigateTo}
      onOpenScan={() => handleOpenScan()}
      profile={TECHNICIAN_PROFILE}
      activeTask={activeTask}
      nowMs={nowMs}
      claimableCount={claimableCount}
      pendingOrRunningCount={pendingOrRunningCount}
      approvalCount={approvalCounts.total}
    >
      {/* Floating feedback toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="mb-4 rounded-xl bg-slate-900 text-white px-4 py-2.5 text-xs sm:text-sm font-medium flex items-center justify-between shadow-md"
        >
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-300 hover:text-white text-xs ml-4 cursor-pointer"
          >
            关闭
          </button>
        </div>
      )}

      {currentView === 'home' && (
        <HomeView
          projects={INITIAL_PROJECTS}
          activeTask={activeTask}
          nowMs={nowMs}
          monthlyHours={monthlySummary.totalHours}
          attendanceDays={monthlySummary.attendanceDays}
          efficiencyRate={monthlySummary.efficiencyRate}
          claimableCount={claimableCount}
          pendingConfirmCount={pendingConfirmCount}
          onOpenScan={handleOpenScan}
          onOpenTimer={handleOpenTimer}
          onOpenInterrupt={handleOpenInterrupt}
          onNavigate={navigateTo}
          onOpenAllProjects={() => navigateTo('execution')}
        />
      )}

      {currentView === 'scan' && (
        <ScanResultView
          components={COMPONENT_UNITS}
          selectedQr={selectedQr}
          onSelectQr={setSelectedQr}
          tasks={state.tasks}
          userRole={TECHNICIAN_PROFILE.role}
          nowMs={nowMs}
          onClaimTask={handleClaimTask}
          onOpenTimer={handleOpenTimer}
          onOpenInterrupt={handleOpenInterrupt}
        />
      )}

      {currentView === 'claim' && (
        <ClaimTasksView
          tasks={state.tasks}
          userRole={TECHNICIAN_PROFILE.role}
          userName={TECHNICIAN_PROFILE.name}
          onClaimTask={handleClaimTask}
          onOpenScan={() => handleOpenScan()}
        />
      )}

      {currentView === 'execution' && (
        <TaskExecutionView
          tasks={state.tasks}
          activeTab={executionTab}
          onTabChange={setExecutionTab}
          nowMs={nowMs}
          onStartWork={handleStartWork}
          onResumeWork={handleResumeWork}
          onOpenTimer={handleOpenTimer}
          onOpenInterrupt={handleOpenInterrupt}
          onGoToClaim={() => navigateTo('claim')}
        />
      )}

      {currentView === 'timer' && (
        <TimerWorkbenchView
          task={focusTask}
          nowMs={nowMs}
          onStartWork={handleStartWork}
          onOpenInterrupt={handleOpenInterrupt}
          onFinishSession={handleFinishSession}
          onSubmitDoubleReview={handleSubmitDoubleReview}
          onAddPhoto={handleAddPhoto}
          onRemovePhoto={handleRemovePhoto}
        />
      )}

      {currentView === 'interrupt' && (
        <InterruptFormView
          task={focusTask}
          technicianName={TECHNICIAN_PROFILE.name}
          nowMs={nowMs}
          onCancel={handleBack}
          onSubmitInterrupt={handleSubmitInterrupt}
          onAddPhoto={handleAddPhoto}
        />
      )}

      {currentView === 'profile' && (
        <ProfileStatsView
          profile={TECHNICIAN_PROFILE}
          tasks={state.tasks}
          weeklyHours={state.weeklyHours}
          punchRecords={state.punchRecords}
          extraCommittedHours={state.extraCommittedHours}
          approvalCount={approvalCounts.total}
          onOpenApproval={() => navigateTo('approval')}
        />
      )}

      {currentView === 'approval' && (
        <SupervisorApprovalView
          supervisor={SUPERVISOR_PROFILE}
          approvals={state.approvals}
          onApprove={handleApproveItem}
          onReject={handleRejectItem}
        />
      )}
    </AppShell>
  );
}
