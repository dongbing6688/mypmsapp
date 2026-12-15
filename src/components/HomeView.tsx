import React from 'react';
import {
  Award,
  CalendarDays,
  ChevronRight,
  Clock,
  ClipboardList,
  ListChecks,
  PauseCircle,
  Play,
  QrCode,
} from 'lucide-react';
import {
  ApprovalItem,
  AppView,
  ProcessTask,
  ProjectSummary,
  UserAccount,
} from '../types/mes';
import { formatDurationHMS, getActiveElapsedSeconds } from '../utils/mesLogic';
import { AiWorkloadForecastCard } from './AiWorkloadForecastCard';

interface HomeViewProps {
  currentUser?: UserAccount;
  projects: ProjectSummary[];
  allTasks?: ProcessTask[];
  approvals?: ApprovalItem[];
  activeTask?: ProcessTask;
  nowMs: number;
  monthlyHours: number;
  attendanceDays: number;
  efficiencyRate: number;
  claimableCount: number;
  pendingConfirmCount: number;
  onOpenScan: (qrCode?: string) => void;
  onOpenTimer: (taskId?: string) => void;
  onOpenInterrupt: (taskId?: string) => void;
  onNavigate: (view: AppView) => void;
  onOpenAllProjects: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  currentUser,
  projects,
  allTasks = [],
  approvals = [],
  activeTask,
  nowMs,
  monthlyHours,
  attendanceDays,
  efficiencyRate,
  claimableCount,
  pendingConfirmCount,
  onOpenScan,
  onOpenTimer,
  onOpenInterrupt,
  onNavigate,
  onOpenAllProjects,
}) => {
  const activeElapsedSec = activeTask
    ? getActiveElapsedSeconds(activeTask, nowMs)
    : 0;
  const activeTimerText = formatDurationHMS(activeElapsedSec).formatted;

  const todayAccumulatedHours = Math.round((3.5 + activeElapsedSec / 36000) * 10) / 10;

  return (
    <div className="space-y-5">
      {/* Top Grid: Scan Hero + Live Status & KPIs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-stretch">
        {/* Hero QR Scan Card */}
        <section className="lg:col-span-7 rounded-2xl bg-gradient-to-br from-[#1664FF] via-[#1353DC] to-[#0F3FB8] text-white p-5 sm:p-6 shadow-md shadow-blue-900/10 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 space-y-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-xs font-medium text-blue-50">
                <span className="w-2 h-2 rounded-full bg-[#2EE59D]" />
                <span>扫码即领 · 自动校验岗位</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold tracking-tight">
                扫描组件 / 项目二维码
              </h3>
              <p className="text-xs sm:text-sm text-blue-100/90">
                贴在设备机座、配电柜或工位看板上，一机一码精准入项
              </p>
            </div>

            <button
              type="button"
              onClick={() => onOpenScan('COMP-2026-L1')}
              aria-label="扫描组件二维码"
              className="w-20 h-20 sm:w-22 sm:h-22 rounded-full bg-white text-[#1664FF] hover:bg-blue-50 active:scale-95 transition-transform flex flex-col items-center justify-center gap-1 shadow-lg shrink-0 cursor-pointer"
            >
              <QrCode className="w-7 h-7" />
              <span className="text-xs font-bold">扫码</span>
            </button>
          </div>

          {/* Live Active Timer Strip */}
          {activeTask ? (
            <div className="mt-5 rounded-xl bg-white/12 border border-white/20 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-blue-50 font-medium">
                  <span className="w-2 h-2 rounded-full bg-[#2EE59D]" />
                  <span>正在现场开工计时中...</span>
                  <span className="font-mono-tabular text-[#2EE59D] font-bold">
                    {activeTimerText}
                  </span>
                </div>
                <p className="text-xs text-blue-100 mt-0.5 truncate">
                  {activeTask.title} · 今日已累计投入工时{' '}
                  <span className="font-mono-tabular font-semibold text-white">
                    {todayAccumulatedHours.toFixed(1)} h
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenTimer(activeTask.id)}
                className="px-3.5 py-2 rounded-lg bg-white text-[#1664FF] hover:bg-blue-50 text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                进入执行台
              </button>
            </div>
          ) : (
            <div className="mt-5 rounded-xl bg-white/12 border border-white/20 px-4 py-3 flex items-center justify-between gap-3">
              <p className="text-xs text-blue-100">
                当前暂无进行中的计时工序，可前往执行台开工或扫码认领。
              </p>
              <button
                type="button"
                onClick={() => onNavigate('execution')}
                className="px-3.5 py-2 rounded-lg bg-white text-[#1664FF] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                去开工
              </button>
            </div>
          )}
        </section>

        {/* Right KPI Column */}
        <div className="lg:col-span-5 grid grid-cols-2 gap-3.5">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="text-left bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 hover:border-blue-300 transition-colors flex flex-col justify-between cursor-pointer"
          >
            <div className="flex items-center justify-between w-full">
              <span className="text-xs sm:text-sm font-medium text-slate-600">
                本月有效工时
              </span>
              <Clock className="w-4 h-4 text-[#1664FF]" />
            </div>
            <div className="my-3">
              <span className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[#1664FF]">
                {monthlyHours.toFixed(1)}
              </span>
              <span className="text-xs text-slate-500 ml-1">h</span>
            </div>
            <p className="text-[11px] sm:text-xs font-medium text-emerald-600 tabular-nums whitespace-nowrap">
              出勤{attendanceDays}天 · 达标率{Math.round(efficiencyRate)}%
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('claim')}
            className="text-left bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 hover:border-amber-300 transition-colors flex flex-col justify-between cursor-pointer"
          >
            <div className="flex items-center justify-between w-full">
              <span className="text-xs sm:text-sm font-medium text-slate-600">
                我的待领/待办
              </span>
              <ClipboardList className="w-4 h-4 text-amber-500" />
            </div>
            <div className="my-3">
              <span className="font-mono-tabular text-2xl sm:text-3xl font-bold text-amber-500">
                {claimableCount + pendingConfirmCount}
              </span>
              <span className="text-xs text-slate-500 ml-1.5">个工序</span>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-500 tabular-nums whitespace-nowrap">
              {claimableCount}个可领 · {pendingConfirmCount}个待办
            </p>
          </button>

          {/* 4 Quick Shortcuts (Desktop & Mobile unified card) */}
          <div className="col-span-2 bg-white rounded-2xl border border-slate-200/90 p-3 sm:p-4 grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => onNavigate('claim')}
              className="flex flex-col items-center justify-center gap-1.5 py-2.5 rounded-xl hover:bg-blue-50/70 transition-colors cursor-pointer min-h-[44px]"
            >
              <span className="w-9 h-9 rounded-xl bg-blue-50 text-[#1664FF] flex items-center justify-center">
                <ListChecks className="w-4.5 h-4.5" />
              </span>
              <span className="text-xs font-medium text-slate-700 whitespace-nowrap">
                可领工序
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenInterrupt(activeTask?.id)}
              className="flex flex-col items-center justify-center gap-1.5 py-2.5 rounded-xl hover:bg-amber-50/70 transition-colors cursor-pointer min-h-[44px]"
            >
              <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <PauseCircle className="w-4.5 h-4.5" />
              </span>
              <span className="text-xs font-medium text-slate-700 whitespace-nowrap">
                中断上报
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="flex flex-col items-center justify-center gap-1.5 py-2.5 rounded-xl hover:bg-indigo-50/70 transition-colors cursor-pointer min-h-[44px]"
            >
              <span className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <CalendarDays className="w-4.5 h-4.5" />
              </span>
              <span className="text-xs font-medium text-slate-700 whitespace-nowrap">
                日工时表
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="flex flex-col items-center justify-center gap-1.5 py-2.5 rounded-xl hover:bg-emerald-50/70 transition-colors cursor-pointer min-h-[44px]"
            >
              <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Award className="w-4.5 h-4.5" />
              </span>
              <span className="text-xs font-medium text-slate-700 whitespace-nowrap">
                我的绩效
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Role-scoped Lightweight Workload & Delivery Risk Forecast (Supervisors & Project Leads only) */}
      {currentUser && allTasks.length > 0 && (
        <AiWorkloadForecastCard
          currentUser={currentUser}
          projects={projects}
          tasks={allTasks}
          approvals={approvals}
          onNavigate={onNavigate}
        />
      )}

      {/* Participating Projects Section (APP-005) */}
      <section aria-labelledby="projects-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4.5 h-4.5 text-[#1664FF]" />
            <h3 id="projects-heading" className="text-sm sm:text-base font-bold text-slate-900">
              我参与的在研在制项目 (APP-005)
            </h3>
          </div>
          <button
            type="button"
            onClick={onOpenAllProjects}
            className="text-xs sm:text-sm font-semibold text-[#1664FF] hover:underline cursor-pointer whitespace-nowrap"
          >
            全部 ({projects.length})
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {projects.map((project) => (
            <article
              key={project.id}
              className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 hover:border-blue-300 transition-colors flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-xs font-semibold text-[#1664FF]">
                    {project.code}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${
                      project.actionStatus === 'go_punch'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {project.stage}
                  </span>
                </div>

                <h4 className="mt-2 text-sm sm:text-base font-bold text-slate-900">
                  {project.name}
                </h4>
                <p className="mt-1 text-xs text-slate-500">
                  分配组件: {project.assignedComponent} · 我的已耗工时:{' '}
                  <span className="font-mono-tabular font-semibold text-slate-700">
                    {project.myHours.toFixed(1)}h
                  </span>
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                <p className="text-xs text-slate-600 truncate">
                  主责工序: {project.primaryProcess}
                </p>

                {project.actionStatus === 'go_punch' ? (
                  <button
                    type="button"
                    onClick={() => onOpenScan(project.linkedComponentQr)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#1664FF] hover:text-[#1252D6] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>去打卡</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate('execution')}
                    className="text-xs font-semibold text-emerald-600 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    已完工待复核
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
