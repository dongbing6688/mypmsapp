import React from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Clock,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { ApprovalItem, AppView, ProcessTask, ProjectSummary, UserAccount } from '../types/mes';
import { calculateQuotaProgress } from '../utils/mesLogic';
import { AiWorkloadForecastCard } from './AiWorkloadForecastCard';

interface ExecutiveDashboardViewProps {
  user: UserAccount;
  projects: ProjectSummary[];
  tasks: ProcessTask[];
  approvals: ApprovalItem[];
  onOpenApproval: () => void;
  onOpenExecution: () => void;
  onNavigate?: (view: AppView) => void;
}

export const ExecutiveDashboardView: React.FC<ExecutiveDashboardViewProps> = ({
  user,
  projects,
  tasks,
  approvals,
  onOpenApproval,
  onOpenExecution,
  onNavigate,
}) => {
  const totalQuota = tasks.reduce((sum, t) => sum + t.quotaHours, 0);
  const totalLogged = tasks.reduce((sum, t) => sum + t.loggedHours, 0);
  const runningCount = tasks.filter((t) => t.status === 'running').length;
  const suspendedCount = tasks.filter((t) => t.status === 'suspended').length;
  const verifiedOrPendingReview = tasks.filter(
    (t) => t.status === 'verified' || t.status === 'completed_pending_review'
  ).length;
  const completionRate = Math.round((verifiedOrPendingReview / Math.max(1, tasks.length)) * 100);

  const deptUtilization = [
    { dept: '智能制造部 · 机械装配组', activeWorkers: 4, rate: 96.4, hours: 682.5 },
    { dept: '智能制造部 · 液压装配组', activeWorkers: 2, rate: 89.2, hours: 318.0 },
    { dept: '电气测控部 · 高压调试组', activeWorkers: 3, rate: 94.8, hours: 492.0 },
  ];

  const handleForecastNavigate = (target: AppView) => {
    if (onNavigate) {
      onNavigate(target);
      return;
    }
    if (target === 'approval') {
      onOpenApproval();
    } else {
      onOpenExecution();
    }
  };

  return (
    <div className="space-y-4">
      {/* Executive Welcome Hero */}
      <section className="rounded-2xl bg-gradient-to-br from-[#165CE6] via-[#1249BE] to-[#0D3999] text-white p-5 sm:p-6 shadow-md shadow-blue-950/15 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-blue-100 font-medium">
              {user.department} · 全局运营驾驶舱
            </p>
            <h3 className="text-lg sm:text-xl font-bold mt-1">
              {user.name} · 全厂项目与工时产能总览
            </h3>
          </div>
          <span className="text-xs font-semibold text-[#2EE59D] whitespace-nowrap shrink-0 tabular-nums">
            在制 {projects.length} 个重点项目
          </span>
        </div>

        <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/15">
          <div>
            <p className="text-[11px] text-blue-100">核定总定额</p>
            <p className="font-mono-tabular text-lg sm:text-2xl font-bold mt-0.5">
              {totalQuota.toFixed(0)} <span className="text-xs font-normal">h</span>
            </p>
          </div>
          <div>
            <p className="text-[11px] text-blue-100">已归集工时</p>
            <p className="font-mono-tabular text-lg sm:text-2xl font-bold text-[#2EE59D] mt-0.5">
              {totalLogged.toFixed(1)} <span className="text-xs font-normal text-blue-100">h</span>
            </p>
          </div>
          <div>
            <p className="text-[11px] text-blue-100">工序完工率</p>
            <p className="font-mono-tabular text-lg sm:text-2xl font-bold mt-0.5">
              {completionRate}%
            </p>
          </div>
        </div>
      </section>

      {/* Lightweight Cross-Project AI Workload & Delivery Risk Forecast */}
      <AiWorkloadForecastCard
        currentUser={user}
        projects={projects}
        tasks={tasks}
        approvals={approvals}
        onNavigate={handleForecastNavigate}
      />

      {/* Quick Executive KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 space-y-1.5">
          <span className="text-xs text-slate-500 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-[#1664FF]" />
            <span>现场开机工序</span>
          </span>
          <p className="font-mono-tabular text-2xl font-bold text-slate-900">
            {runningCount} <span className="text-xs font-normal text-slate-500">项</span>
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 space-y-1.5">
          <span className="text-xs text-slate-500 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <span>异常挂起预警</span>
          </span>
          <p className="font-mono-tabular text-2xl font-bold text-amber-600">
            {suspendedCount} <span className="text-xs font-normal text-slate-500">项</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenApproval}
          className="text-left bg-white rounded-2xl border border-slate-200/90 hover:border-[#1664FF] p-4 space-y-1.5 transition-colors cursor-pointer"
        >
          <span className="text-xs text-slate-500 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#1664FF]" />
              <span>待督办审批</span>
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          </span>
          <p className="font-mono-tabular text-2xl font-bold text-[#1664FF]">
            {approvals.length} <span className="text-xs font-normal text-slate-500">单</span>
          </p>
        </button>

        <button
          type="button"
          onClick={onOpenExecution}
          className="text-left bg-white rounded-2xl border border-slate-200/90 hover:border-emerald-400 p-4 space-y-1.5 transition-colors cursor-pointer"
        >
          <span className="text-xs text-slate-500 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
              <span>人效达标均值</span>
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          </span>
          <p className="font-mono-tabular text-2xl font-bold text-emerald-600">
            94.2%
          </p>
        </button>
      </div>

      {/* Project Delivery Progress & Workshop Efficiency */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-[#1664FF]" />
              <span>重点在制项目工时消耗与交付监控</span>
            </h4>
            <button
              type="button"
              onClick={onOpenExecution}
              className="text-xs font-semibold text-[#1664FF] hover:underline cursor-pointer whitespace-nowrap"
            >
              查看工序明细
            </button>
          </div>

          <div className="space-y-3">
            {projects.map((prj) => {
              const prjTasks = tasks.filter((t) => t.projectShortCode === prj.shortCode);
              const qSum = prjTasks.reduce((s, t) => s + t.quotaHours, 0);
              const lSum = prjTasks.reduce((s, t) => s + t.loggedHours, 0);
              const prog = calculateQuotaProgress(lSum, qSum);
              const blocked = prjTasks.filter((t) => t.status === 'suspended').length;

              return (
                <div
                  key={prj.id}
                  className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono-tabular font-semibold text-[#1664FF]">
                      {prj.code} · {prj.pm} 负责
                    </span>
                    <span
                      className={`font-semibold ${
                        blocked > 0 ? 'text-amber-600' : 'text-emerald-600'
                      }`}
                    >
                      {blocked > 0 ? `${blocked} 项缺料挂起` : '进度正常'}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900">{prj.name}</p>
                  <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#1664FF]"
                      style={{ width: `${prog.clampedPercent}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
                    <span>
                      已投入 {lSum.toFixed(1)}h / 定额 {qSum.toFixed(1)}h
                    </span>
                    <span className="font-mono-tabular font-semibold text-slate-700">
                      {prog.percent.toFixed(1)}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 space-y-3.5">
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>车间班组月度产能与达标率</span>
          </h4>
          <div className="divide-y divide-slate-100">
            {deptUtilization.map((row) => (
              <div key={row.dept} className="py-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs sm:text-sm font-semibold text-slate-900">
                    {row.dept}
                  </p>
                  <span className="font-mono-tabular text-xs font-bold text-emerald-600">
                    {row.rate}%
                  </span>
                </div>
                <p className="text-xs text-slate-500 tabular-nums">
                  在岗 {row.activeWorkers} 人 · 累计核定 {row.hours.toFixed(1)} h
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
