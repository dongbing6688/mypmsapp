import React from 'react';
import {
  CheckCircle2,
  Clock,
  PauseCircle,
  Play,
  ShieldCheck,
  Timer,
} from 'lucide-react';
import { ExecutionTab, ProcessTask } from '../types/mes';
import {
  calculateQuotaProgress,
  formatDurationHM,
  getActiveElapsedSeconds,
} from '../utils/mesLogic';

interface TaskExecutionViewProps {
  tasks: ProcessTask[];
  activeTab: ExecutionTab;
  onTabChange: (tab: ExecutionTab) => void;
  nowMs: number;
  onStartWork: (taskId: string) => void;
  onResumeWork: (taskId: string) => void;
  onOpenTimer: (taskId: string) => void;
  onOpenInterrupt: (taskId: string) => void;
  onGoToClaim: () => void;
}

export const TaskExecutionView: React.FC<TaskExecutionViewProps> = ({
  tasks,
  activeTab,
  onTabChange,
  nowMs,
  onStartWork,
  onResumeWork,
  onOpenTimer,
  onOpenInterrupt,
  onGoToClaim,
}) => {
  const activeOrSuspended = tasks.filter(
    (t) => t.status === 'running' || t.status === 'suspended'
  );
  const pendingStart = tasks.filter((t) => t.status === 'pending_start');
  const completedTasks = tasks.filter(
    (t) => t.status === 'completed_pending_review' || t.status === 'verified'
  );

  const runningTasks = tasks.filter((t) => t.status === 'running');
  const runningSeconds = runningTasks.reduce(
    (acc, t) => acc + getActiveElapsedSeconds(t, nowMs),
    0
  );
  // Base 3h00m completed earlier today + active running seconds
  const todayTotalSeconds = 3 * 3600 + runningSeconds;

  const visibleList =
    activeTab === 'active_or_suspended'
      ? activeOrSuspended
      : activeTab === 'pending_start'
        ? pendingStart
        : completedTasks;

  return (
    <div className="space-y-4">
      {/* Today Accumulated Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm text-slate-700 whitespace-nowrap min-w-0">
          <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-[#1664FF] shrink-0" />
          <span>今日累计工时:</span>
          <strong className="font-mono-tabular text-slate-900 text-xs sm:text-base">
            {formatDurationHM(todayTotalSeconds)}
          </strong>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-blue-50 text-[#1664FF] text-[11px] sm:text-xs font-semibold tabular-nums whitespace-nowrap shrink-0">
          {runningTasks.length}项开工进行中
        </span>
      </div>

      {/* Segmented Underline Tabs */}
      <div
        role="tablist"
        aria-label="我的任务状态分类"
        className="bg-white rounded-2xl border border-slate-200/90 grid grid-cols-3 px-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'active_or_suspended'}
          onClick={() => onTabChange('active_or_suspended')}
          className={`relative min-h-[46px] py-3 px-1 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer flex items-center justify-center gap-1 ${
            activeTab === 'active_or_suspended'
              ? 'text-[#1664FF]'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <span>进行中/挂起</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[11px] leading-none tabular-nums ${
              activeTab === 'active_or_suspended'
                ? 'bg-blue-100 text-[#1664FF]'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {activeOrSuspended.length}
          </span>
          {activeTab === 'active_or_suspended' && (
            <span
              aria-hidden="true"
              className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 sm:w-16 h-0.5 rounded-full bg-[#1664FF]"
            />
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'pending_start'}
          onClick={() => onTabChange('pending_start')}
          className={`relative min-h-[46px] py-3 px-1 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer flex items-center justify-center gap-1 ${
            activeTab === 'pending_start'
              ? 'text-[#1664FF]'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <span>已领待开工</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[11px] leading-none tabular-nums ${
              activeTab === 'pending_start'
                ? 'bg-blue-100 text-[#1664FF]'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {pendingStart.length}
          </span>
          {activeTab === 'pending_start' && (
            <span
              aria-hidden="true"
              className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 sm:w-16 h-0.5 rounded-full bg-[#1664FF]"
            />
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'completed'}
          onClick={() => onTabChange('completed')}
          className={`relative min-h-[46px] py-3 px-1 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer flex items-center justify-center gap-1 ${
            activeTab === 'completed'
              ? 'text-[#1664FF]'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <span>已完工复核</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[11px] leading-none tabular-nums ${
              activeTab === 'completed'
                ? 'bg-blue-100 text-[#1664FF]'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {completedTasks.length}
          </span>
          {activeTab === 'completed' && (
            <span
              aria-hidden="true"
              className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 sm:w-16 h-0.5 rounded-full bg-[#1664FF]"
            />
          )}
        </button>
      </div>

      {/* Cards Grid */}
      {visibleList.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-700">
            该分类下暂无任务
          </p>
          <button
            type="button"
            onClick={onGoToClaim}
            className="px-4 py-2 rounded-xl bg-[#1664FF] text-white text-xs font-semibold cursor-pointer"
          >
            前往可领工序申领
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visibleList.map((task) => {
            const elapsedSec = getActiveElapsedSeconds(task, nowMs);
            const progress = calculateQuotaProgress(
              task.loggedHours,
              task.quotaHours
            );

            if (task.status === 'running') {
              return (
                <article
                  key={task.id}
                  className="bg-white rounded-2xl border-2 border-[#1664FF] p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-blue-50 text-[#1664FF] text-[11px] sm:text-xs font-mono-tabular font-semibold whitespace-nowrap truncate">
                        {task.projectShortCode} · {task.componentName}
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-[#1664FF] text-[11px] sm:text-xs font-semibold tabular-nums whitespace-nowrap shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#1664FF]" />
                        <span>正在计时 ({formatDurationHM(elapsedSec)})</span>
                      </span>
                    </div>

                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900">
                        {task.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1">
                        所属项目: {task.projectName}
                      </p>
                    </div>

                    {/* Progress bar */}
                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500">
                          工时进度 (定额{task.quotaHours}h)
                        </span>
                        <span className="font-mono-tabular font-bold text-slate-900">
                          {task.loggedHours.toFixed(1)} h /{' '}
                          {task.quotaHours.toFixed(1)} h ({progress.percent}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#1664FF] transition-all"
                          style={{ width: `${progress.clampedPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => onOpenInterrupt(task.id)}
                      className="py-2.5 px-3 rounded-xl border border-amber-400 text-amber-700 bg-amber-50/40 hover:bg-amber-50 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <PauseCircle className="w-4 h-4" />
                      <span>登记中断</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenTimer(task.id)}
                      className="py-2.5 px-3 rounded-xl bg-[#1664FF] hover:bg-[#1252D6] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Timer className="w-4 h-4" />
                      <span>执行计时台</span>
                    </button>
                  </div>
                </article>
              );
            }

            if (task.status === 'suspended') {
              return (
                <article
                  key={task.id}
                  className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-mono-tabular font-semibold">
                        {task.projectShortCode} · {task.componentName}
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                        <span>中断挂起 (等外协件)</span>
                      </span>
                    </div>

                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900">
                        {task.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1">
                        所属项目: {task.projectName}
                      </p>
                    </div>

                    <div className="rounded-xl bg-amber-50/80 border border-amber-200/70 px-3.5 py-2.5 text-xs text-amber-900 leading-relaxed">
                      <strong className="font-semibold">挂起说明: </strong>
                      {task.suspendReasonDetail || '已上报主管协调处理中'}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-500 tabular-nums">
                      已计有效工时:{' '}
                      <strong className="font-mono-tabular text-slate-800">
                        {task.loggedHours.toFixed(1)} h
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => onResumeWork(task.id)}
                      className="px-4 py-2.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>物料已齐 · 恢复开工</span>
                    </button>
                  </div>
                </article>
              );
            }

            if (task.status === 'pending_start') {
              return (
                <article
                  key={task.id}
                  className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-mono-tabular font-semibold">
                        {task.projectShortCode} · {task.componentName}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-semibold">
                        审批已通过 · 待开工
                      </span>
                    </div>

                    <h3 className="text-sm sm:text-base font-bold text-slate-900">
                      {task.title}
                    </h3>
                    <p className="text-xs text-slate-500 tabular-nums">
                      定额工时: {task.quotaHours.toFixed(1)} h · {task.kitMessage}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-500 tabular-nums">
                      派工时间: {task.assignedAt || '今日 11:30'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onStartWork(task.id)}
                      className="px-4 py-2 rounded-xl border border-[#1664FF] text-[#1664FF] hover:bg-blue-50 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>点击开工打卡</span>
                    </button>
                  </div>
                </article>
              );
            }

            // Completed / Verified
            return (
              <article
                key={task.id}
                className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-xs font-mono-tabular font-semibold">
                      {task.projectShortCode} · {task.componentName}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        task.status === 'verified'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-blue-50 text-[#1664FF]'
                      }`}
                    >
                      {task.status === 'verified' ? (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>双人复核已通过</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>已完工 · 待双人复核</span>
                        </>
                      )}
                    </span>
                  </div>

                  <h3 className="text-sm sm:text-base font-bold text-slate-900">
                    {task.title}
                  </h3>
                  <p className="text-xs text-slate-500">
                    所属项目: {task.projectName}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600 tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      核定工时: {task.loggedHours.toFixed(1)} h /{' '}
                      {task.quotaHours.toFixed(1)} h
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenTimer(task.id)}
                    className="text-[#1664FF] font-semibold hover:underline cursor-pointer"
                  >
                    查看报工留痕
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
