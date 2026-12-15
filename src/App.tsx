import { useEffect, useState } from 'react';
import { AdminConsoleView } from './components/AdminConsoleView';
import { AppShell } from './components/AppShell';
import { ClaimTasksView } from './components/ClaimTasksView';
import { ExecutiveDashboardView } from './components/ExecutiveDashboardView';
import { HomeView } from './components/HomeView';
import { InterruptFormView } from './components/InterruptFormView';
import { LoginView } from './components/LoginView';
import { ProfileStatsView } from './components/ProfileStatsView';
import { ScanResultView } from './components/ScanResultView';
import { SupervisorApprovalView } from './components/SupervisorApprovalView';
import { TaskExecutionView } from './components/TaskExecutionView';
import { TimerWorkbenchView } from './components/TimerWorkbenchView';
import {
  COMPONENT_UNITS,
  DEMO_USER_ACCOUNTS,
  INITIAL_APPROVALS,
  INITIAL_PROJECTS,
  INITIAL_PUNCH_RECORDS,
  INITIAL_TASKS,
  INITIAL_WEEKLY_HOURS,
  TECHNICIAN_PROFILE,
} from './data/seedData';
import {
  ApprovalItem,
  AppView,
  ExecutionTab,
  PhotoEvidence,
  ProcessTask,
  PunchRecord,
  UserAccount,
  WeeklyDayHours,
} from './types/mes';
import {
  approveApprovalItem,
  buildSupervisorProfileFromUser,
  buildTechnicianProfileFromUser,
  canAccessView,
  claimProcessTask,
  computeMonthlySummary,
  filterClaimableTasks,
  finishWorkSession,
  getActiveElapsedSeconds,
  getApprovalCounts,
  getDefaultViewForUser,
  getMenuItemsForUser,
  rejectApprovalItem,
  startTaskWork,
  submitTaskForDoubleReview,
  SuspendPayload,
  suspendTaskWithInterrupt,
} from './utils/mesLogic';

const STORAGE_KEY = 'xinen_mes_v1_state';

interface PersistedMesState {
  currentUserId: string | null;
  tasks: ProcessTask[];
  punchRecords: PunchRecord[];
  weeklyHours: WeeklyDayHours[];
  extraCommittedHours: number;
  approvals: ApprovalItem[];
}

function buildFreshSeedState(preserveUserId: string | null = null): PersistedMesState {
  const bootNow = Date.now();
  return {
    currentUserId: preserveUserId,
    tasks: INITIAL_TASKS.map((t) =>
      t.status === 'running' ? { ...t, activeSessionStartedAt: bootNow } : t
    ),
    punchRecords: INITIAL_PUNCH_RECORDS,
    weeklyHours: INITIAL_WEEKLY_HOURS,
    extraCommittedHours: 0,
    approvals: INITIAL_APPROVALS,
  };
}

function createInitialState(): PersistedMesState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedMesState>;
      if (Array.isArray(parsed.tasks) && Array.isArray(parsed.punchRecords)) {
        return {
          currentUserId:
            typeof parsed.currentUserId === 'string'
              ? parsed.currentUserId
              : null,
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
  return buildFreshSeedState(null);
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
  executive: '管理层经营总览',
  admin: '系统管理控制台',
};

export default function App() {
  const [state, setState] = useState<PersistedMesState>(() => createInitialState());
  const initialLoggedUser = DEMO_USER_ACCOUNTS.find(
    (u) => u.id === state.currentUserId
  );
  const [currentView, setCurrentView] = useState<AppView>(() =>
    initialLoggedUser ? getDefaultViewForUser(initialLoggedUser) : 'home'
  );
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

  const currentUser =
    DEMO_USER_ACCOUNTS.find((u) => u.id === state.currentUserId) ?? null;

  const navigateTo = (next: AppView) => {
    if (currentUser && !canAccessView(currentUser, next)) {
      setToast('当前登录角色暂无该模块访问权限');
      return;
    }
    setPrevView(currentView);
    if (next === 'execution') {
      setExecutionTab('active_or_suspended');
    }
    setCurrentView(next);
  };

  const handleLoginSuccess = (user: UserAccount) => {
    const landing = getDefaultViewForUser(user);
    setState((prev) => ({
      ...prev,
      currentUserId: user.id,
    }));
    setPrevView(landing);
    setCurrentView(landing);
    setToast(`欢迎 ${user.name}（${user.roleGroupLabel}），已加载专属工作台菜单`);
  };

  const handleLogout = () => {
    setState((prev) => ({
      ...prev,
      currentUserId: null,
    }));
    setToast(null);
  };

  const handleResetDemoData = (preserveCurrentUser = false) => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setState((prev) =>
      buildFreshSeedState(preserveCurrentUser ? prev.currentUserId : null)
    );
    setSelectedTaskId('tsk-081');
    setSelectedQr('COMP-2026-L1');
  };

  const handleBack = () => {
    const fallbackHome = currentUser ? getDefaultViewForUser(currentUser) : 'home';
    if (currentView === 'interrupt') {
      setCurrentView(prevView === 'interrupt' ? 'execution' : prevView);
      return;
    }
    if (currentView === 'timer') {
      setCurrentView('execution');
      return;
    }
    if (currentView === 'approval') {
      setCurrentView(
        prevView === 'profile' || prevView === 'executive' || prevView === 'admin'
          ? prevView
          : fallbackHome
      );
      return;
    }
    setCurrentView(fallbackHome);
  };

  const activeProfile = currentUser
    ? buildTechnicianProfileFromUser(currentUser, TECHNICIAN_PROFILE)
    : TECHNICIAN_PROFILE;
  const activeSupervisor = currentUser
    ? buildSupervisorProfileFromUser(currentUser)
    : buildSupervisorProfileFromUser(DEMO_USER_ACCOUNTS[0]);

  const activeTask = state.tasks.find((t) => t.status === 'running');
  const focusTask =
    state.tasks.find((t) => t.id === selectedTaskId) ??
    activeTask ??
    state.tasks[0];

  const claimableCount = filterClaimableTasks(
    state.tasks,
    'role_match',
    activeProfile.role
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
    activeProfile,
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

  if (!currentUser) {
    return (
      <LoginView
        accounts={DEMO_USER_ACCOUNTS}
        onLoginSuccess={handleLoginSuccess}
        onResetDemoData={() => handleResetDemoData(false)}
      />
    );
  }

  const roleMenuItems = getMenuItemsForUser(currentUser);
  const defaultLandingView = getDefaultViewForUser(currentUser);
  const resolvedView = canAccessView(currentUser, currentView)
    ? currentView
    : defaultLandingView;
  const canScan = canAccessView(currentUser, 'scan');

  return (
    <AppShell
      currentView={resolvedView}
      pageTitle={VIEW_TITLES[resolvedView]}
      canGoBack={resolvedView !== defaultLandingView}
      canScan={canScan}
      onBack={handleBack}
      onNavigate={navigateTo}
      onOpenScan={() => handleOpenScan()}
      onLogout={handleLogout}
      currentUser={currentUser}
      menuItems={roleMenuItems}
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
            className="text-slate-300 hover:text-white text-xs ml-4 whitespace-nowrap shrink-0 cursor-pointer"
          >
            关闭
          </button>
        </div>
      )}

      {resolvedView === 'home' && (
        <HomeView
          currentUser={currentUser}
          projects={INITIAL_PROJECTS}
          allTasks={state.tasks}
          approvals={state.approvals}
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

      {resolvedView === 'scan' && (
        <ScanResultView
          components={COMPONENT_UNITS}
          selectedQr={selectedQr}
          onSelectQr={setSelectedQr}
          tasks={state.tasks}
          userRole={activeProfile.role}
          nowMs={nowMs}
          onClaimTask={handleClaimTask}
          onOpenTimer={handleOpenTimer}
          onOpenInterrupt={handleOpenInterrupt}
          onResumeWork={handleResumeWork}
        />
      )}

      {resolvedView === 'claim' && (
        <ClaimTasksView
          tasks={state.tasks}
          userRole={activeProfile.role}
          userName={activeProfile.name}
          onClaimTask={handleClaimTask}
          onOpenScan={() => handleOpenScan()}
        />
      )}

      {resolvedView === 'execution' && (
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

      {resolvedView === 'timer' && (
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

      {resolvedView === 'interrupt' && (
        <InterruptFormView
          task={focusTask}
          technicianName={activeProfile.name}
          nowMs={nowMs}
          onCancel={handleBack}
          onSubmitInterrupt={handleSubmitInterrupt}
          onAddPhoto={handleAddPhoto}
        />
      )}

      {resolvedView === 'profile' && (
        <ProfileStatsView
          profile={activeProfile}
          tasks={state.tasks}
          weeklyHours={state.weeklyHours}
          punchRecords={state.punchRecords}
          extraCommittedHours={state.extraCommittedHours}
          onLogout={handleLogout}
        />
      )}

      {resolvedView === 'approval' && (
        <SupervisorApprovalView
          supervisor={activeSupervisor}
          currentUser={currentUser}
          tasks={state.tasks}
          approvals={state.approvals}
          onApprove={handleApproveItem}
          onReject={handleRejectItem}
        />
      )}

      {resolvedView === 'executive' && (
        <ExecutiveDashboardView
          user={currentUser}
          projects={INITIAL_PROJECTS}
          tasks={state.tasks}
          approvals={state.approvals}
          onOpenApproval={() => navigateTo('approval')}
          onOpenExecution={() => navigateTo('execution')}
          onNavigate={navigateTo}
        />
      )}

      {resolvedView === 'admin' && (
        <AdminConsoleView
          currentUser={currentUser}
          accounts={DEMO_USER_ACCOUNTS}
          components={COMPONENT_UNITS}
          onSwitchUser={handleLoginSuccess}
          onResetDemoData={() => handleResetDemoData(true)}
        />
      )}
    </AppShell>
  );
}

