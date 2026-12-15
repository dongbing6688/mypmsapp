import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Filter,
  Info,
  Lock,
  QrCode,
  Sparkles,
  X,
} from 'lucide-react';
import { AiClaimTipsResult, ClaimFilterTab, ProcessTask } from '../types/mes';
import { canClaimProcess, filterClaimableTasks } from '../utils/mesLogic';

interface ClaimTasksViewProps {
  tasks: ProcessTask[];
  userRole: string;
  userName: string;
  onClaimTask: (taskId: string) => void;
  onOpenScan: () => void;
}

export const ClaimTasksView: React.FC<ClaimTasksViewProps> = ({
  tasks,
  userRole,
  userName,
  onClaimTask,
  onOpenScan,
}) => {
  const [filterTab, setFilterTab] = useState<ClaimFilterTab>('role_match');
  const [projectFilter, setProjectFilter] = useState<string | null>(null);
  const [sopTask, setSopTask] = useState<ProcessTask | null>(null);
  const [confirmClaimTask, setConfirmClaimTask] = useState<ProcessTask | null>(null);
  const [tipsByTask, setTipsByTask] = useState<Record<string, AiClaimTipsResult>>({});
  const [tipsLoading, setTipsLoading] = useState(false);
  const [tipsError, setTipsError] = useState<string | null>(null);

  const handleLoadClaimTips = async (task: ProcessTask) => {
    setTipsLoading(true);
    setTipsError(null);
    try {
      const res = await fetch('/api/ai/claim-tips', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task: {
            taskCode: task.taskCode,
            title: task.title,
            workRequirement: task.workRequirement,
            sopSteps: task.sopSteps,
            kitMessage: task.kitMessage,
            requiredRole: task.requiredRole,
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : `AI 避坑提醒获取失败 (${res.status})`
        );
      }
      setTipsByTask((prev) => ({
        ...prev,
        [task.id]: data as AiClaimTipsResult,
      }));
    } catch (err) {
      setTipsError(
        err instanceof Error ? err.message : 'AI 避坑提示暂时不可用，请重试'
      );
    } finally {
      setTipsLoading(false);
    }
  };

  const roleMatchCount = filterClaimableTasks(
    tasks,
    'role_match',
    userRole,
    projectFilter
  ).length;
  const allReleasedCount = filterClaimableTasks(
    tasks,
    'all_released',
    userRole,
    projectFilter
  ).length;
  const crossRoleCount = filterClaimableTasks(
    tasks,
    'cross_role',
    userRole,
    projectFilter
  ).length;

  const visibleTasks = filterClaimableTasks(
    tasks,
    filterTab,
    userRole,
    projectFilter
  );

  const projectCodes = Array.from(
    new Set(tasks.map((t) => t.projectShortCode))
  );

  return (
    <div className="space-y-4">
      {/* Qualification & Project QR Filter Subbar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-700">
          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
          <span>
            当前资质: <strong className="font-semibold">{userRole}</strong> ·{' '}
            {userName}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenScan}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#1664FF] hover:text-[#1252D6] cursor-pointer whitespace-nowrap"
          >
            <QrCode className="w-4 h-4" />
            <span>扫码筛选项目</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs + Project Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setFilterTab('role_match')}
            className={`px-3.5 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              filterTab === 'role_match'
                ? 'bg-[#1664FF] text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            岗位匹配 ({roleMatchCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('all_released')}
            className={`px-3.5 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              filterTab === 'all_released'
                ? 'bg-[#1664FF] text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            全部已释放 ({allReleasedCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('cross_role')}
            className={`px-3.5 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              filterTab === 'cross_role'
                ? 'bg-[#1664FF] text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            跨岗协作 ({crossRoleCount})
          </button>
        </div>

        {/* Project Filter Chip */}
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-400" />
          <label htmlFor="claim-project-filter" className="sr-only">
            按项目筛选
          </label>
          <select
            id="claim-project-filter"
            value={projectFilter ?? ''}
            onChange={(e) =>
              setProjectFilter(e.target.value ? e.target.value : null)
            }
            className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">全部项目</option>
            {projectCodes.map((code) => (
              <option key={code} value={code}>
                项目 {code}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Business Rule Info Box */}
      <div className="rounded-xl bg-blue-50/90 border border-blue-200/80 px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-blue-900">
        <Info className="w-4 h-4 text-[#1664FF] mt-0.5 shrink-0" />
        <p>
          根据新恩智能业务规则，仅前置工序齐套检验通过的工序方可申领。
        </p>
      </div>

      {/* Task Cards Grid */}
      {visibleTasks.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-700">
            当前筛选条件下暂无可领工序
          </p>
          <p className="text-xs text-slate-500">
            可切换「全部已释放」查看其他岗位工序或清除项目筛选。
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visibleTasks.map((task) => {
            const claimCheck = canClaimProcess(task, userRole);
            const isLocked = task.status === 'locked' || !task.kitPassed;

            return (
              <article
                key={task.id}
                className={`bg-white rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-4 ${
                  isLocked ? 'border-slate-200/80 bg-slate-50/40' : 'border-slate-200/90'
                }`}
              >
                <div className="space-y-3">
                  {/* Top tag row */}
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-md text-xs font-mono-tabular font-semibold ${
                        isLocked
                          ? 'bg-slate-100 text-slate-600'
                          : 'bg-blue-50 text-[#1664FF]'
                      }`}
                    >
                      {task.projectShortCode} · {task.componentName}
                    </span>

                    {isLocked ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 text-xs font-semibold">
                        前置未完成 · 锁定中
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
                        齐套通过 · 可申领
                      </span>
                    )}
                  </div>

                  {/* Title & Project */}
                  <div>
                    <h4 className="text-sm sm:text-base font-bold text-slate-900">
                      {task.title}
                    </h4>
                    <p className="text-xs text-slate-500 mt-1">
                      所属项目: {task.projectName}
                    </p>
                  </div>

                  {/* Quota & Supervisor */}
                  {!isLocked && (
                    <div className="flex items-center justify-between text-xs sm:text-sm text-slate-600 pt-1">
                      <span>
                        定额工时:{' '}
                        <strong className="font-mono-tabular text-slate-900">
                          {task.quotaHours.toFixed(1)} h
                        </strong>
                      </span>
                      <span>
                        主管审批:{' '}
                        <strong className="text-slate-900 font-medium">
                          {task.supervisor}
                        </strong>
                      </span>
                    </div>
                  )}

                  {/* Kit Check Status Banner */}
                  {isLocked ? (
                    <div className="rounded-xl bg-amber-50 border border-amber-200/70 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                      <span className="text-amber-800 font-medium">
                        {task.kitMessage}
                      </span>
                      <span className="text-amber-600 font-semibold whitespace-nowrap shrink-0">
                        锁定
                      </span>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-emerald-50/90 border border-emerald-200/70 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                      <span className="text-emerald-800 font-medium flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>前置校验: {task.kitMessage} ✓</span>
                      </span>
                      <span className="text-emerald-600 font-semibold whitespace-nowrap shrink-0">
                        无阻碍
                      </span>
                    </div>
                  )}
                </div>

                {/* Footer Action Row */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
                  {isLocked ? (
                    <>
                      <span className="text-xs text-slate-500 tabular-nums">
                        预计释放: {task.expectedReleaseDate || '待定'}
                      </span>
                      <button
                        type="button"
                        disabled
                        className="px-4 py-2.5 rounded-xl bg-slate-200 text-slate-500 text-xs font-semibold flex items-center gap-1.5 cursor-not-allowed whitespace-nowrap"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>等待前置节点</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setSopTask(task)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#1664FF] cursor-pointer whitespace-nowrap min-h-[40px]"
                      >
                        <span>工序SOP说明</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setConfirmClaimTask(task)}
                        className="px-4 py-2.5 rounded-xl bg-[#1664FF] hover:bg-[#1252D6] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <ClipboardCheck className="w-4 h-4" />
                        <span>
                          {claimCheck.allowed
                            ? '申请领用工序 (APP-103)'
                            : '跨岗协作申领 (APP-103)'}
                        </span>
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* SOP Modal */}
      {sopTask && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sop-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-mono-tabular font-semibold text-[#1664FF]">
                  {sopTask.taskCode} · {sopTask.componentName}
                </span>
                <h4
                  id="sop-modal-title"
                  className="text-base font-bold text-slate-900 mt-1"
                >
                  {sopTask.title} — 作业SOP规范
                </h4>
              </div>
              <button
                type="button"
                aria-label="关闭SOP弹窗"
                onClick={() => setSopTask(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs text-slate-700 leading-relaxed">
              <span className="font-semibold text-slate-900">工艺要求: </span>
              {sopTask.workRequirement}
            </div>

            <ol className="space-y-2 text-xs sm:text-sm text-slate-700">
              {sopTask.sopSteps.map((step, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50/60"
                >
                  <span className="w-5 h-5 rounded-full bg-blue-100 text-[#1664FF] font-mono-tabular font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>

            {/* AI Pre-Claim SOP Pitfall Tips */}
            <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1664FF]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>AI 领工前置避坑提醒</span>
                </span>
                <button
                  type="button"
                  data-testid="ai-claim-tips-btn"
                  disabled={tipsLoading}
                  onClick={() => void handleLoadClaimTips(sopTask)}
                  className="px-2.5 py-1 rounded-lg bg-[#1664FF] hover:bg-[#1252D6] disabled:opacity-60 text-white text-[11px] font-semibold cursor-pointer"
                >
                  {tipsLoading
                    ? '提炼中...'
                    : tipsByTask[sopTask.id]
                      ? '刷新提醒'
                      : '提炼避坑要点'}
                </button>
              </div>

              {tipsError && (
                <div
                  role="alert"
                  className="rounded-lg bg-amber-50 border border-amber-200 p-2 text-[11px] text-amber-900 flex items-start gap-1.5"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>{tipsError}</span>
                </div>
              )}

              {tipsByTask[sopTask.id] && (
                <div
                  data-testid="ai-claim-tips-result"
                  className="rounded-lg bg-white border border-blue-100 p-2.5 space-y-1.5"
                >
                  <ul className="space-y-1">
                    {tipsByTask[sopTask.id].pitfallTips.map((tip, i) => (
                      <li
                        key={`${i}-${tip}`}
                        className="text-xs text-slate-700 flex items-start gap-1.5"
                      >
                        <span className="text-[#1664FF] font-bold">•</span>
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-[11px] font-medium text-amber-700 pt-1 border-t border-slate-100">
                    工具与配合确认: {tipsByTask[sopTask.id].toolAndKitCheck}
                  </p>
                </div>
              )}
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSopTask(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                关闭
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = sopTask;
                  setSopTask(null);
                  setConfirmClaimTask(target);
                }}
                className="px-4 py-2.5 rounded-xl bg-[#1664FF] hover:bg-[#1252D6] text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                立即申领此工序
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Claim Confirmation Modal (APP-103) */}
      {confirmClaimTask && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="claim-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-semibold text-[#1664FF]">
                  APP-103 · 工序领用确认
                </span>
                <h4
                  id="claim-modal-title"
                  className="text-base font-bold text-slate-900 mt-1"
                >
                  确认申领并加入我的待开工任务？
                </h4>
              </div>
              <button
                type="button"
                aria-label="取消申领弹窗"
                onClick={() => setConfirmClaimTask(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5 text-xs">
              <p className="font-bold text-slate-900 text-sm">
                {confirmClaimTask.title}
              </p>
              <p className="text-slate-600">
                项目组件: {confirmClaimTask.projectShortCode} ·{' '}
                {confirmClaimTask.componentName}
              </p>
              <p className="text-slate-600 tabular-nums">
                定额工时: {confirmClaimTask.quotaHours.toFixed(1)} h · 核准主管:{' '}
                {confirmClaimTask.supervisor}
              </p>
              {confirmClaimTask.isCrossRole && (
                <p className="text-amber-700 font-medium pt-1">
                  提示: 该工序为跨岗协作工序，领用后将抄送原岗位主管协同核验。
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmClaimTask(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  onClaimTask(confirmClaimTask.id);
                  setConfirmClaimTask(null);
                }}
                className="px-5 py-2.5 rounded-xl bg-[#1664FF] hover:bg-[#1252D6] text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                确认领用工序
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
