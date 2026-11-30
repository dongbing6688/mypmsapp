import React from 'react';
import {
  ArrowLeft,
  ChevronRight,
  ClipboardCheck,
  Home,
  ListChecks,
  PlayCircle,
  QrCode,
  ShieldCheck,
  User,
} from 'lucide-react';
import { AppView, ProcessTask, TechnicianProfile } from '../types/mes';
import { formatDurationHMS, getActiveElapsedSeconds } from '../utils/mesLogic';

interface AppShellProps {
  currentView: AppView;
  pageTitle: string;
  canGoBack: boolean;
  onBack: () => void;
  onNavigate: (view: AppView) => void;
  onOpenScan: () => void;
  profile: TechnicianProfile;
  activeTask?: ProcessTask;
  nowMs: number;
  claimableCount: number;
  pendingOrRunningCount: number;
  approvalCount: number;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  currentView,
  pageTitle,
  canGoBack,
  onBack,
  onNavigate,
  onOpenScan,
  profile,
  activeTask,
  nowMs,
  claimableCount,
  pendingOrRunningCount,
  approvalCount,
  children,
}) => {
  const navItems: {
    id: AppView;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'home', label: '首页/扫码', icon: Home },
    { id: 'claim', label: '可领工序', icon: ListChecks, badge: claimableCount },
    { id: 'execution', label: '任务执行', icon: PlayCircle, badge: pendingOrRunningCount },
    { id: 'profile', label: '个人工时', icon: User },
  ];

  const activeTabId: AppView =
    currentView === 'scan'
      ? 'home'
      : currentView === 'timer' || currentView === 'interrupt'
        ? 'execution'
        : currentView === 'approval'
          ? 'profile'
          : currentView;

  const activeElapsed = activeTask ? getActiveElapsedSeconds(activeTask, nowMs) : 0;
  const formattedTimer = formatDurationHMS(activeElapsed).formatted;

  return (
    <div className="min-h-screen bg-[#F4F7FB] text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Left Workshop Rail (lg+) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-72 lg:shrink-0 bg-white border-r border-slate-200/90 sticky top-0 h-screen">
        {/* Brand Header */}
        <div className="bg-[#1664FF] text-white px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white text-[#1664FF] font-extrabold text-sm flex items-center justify-center shadow-sm shrink-0">
              XE
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-bold tracking-tight truncate">
                新恩智能工程作业端
              </h1>
              <p className="text-xs text-blue-100 truncate">
                项目任务与工时绩效系统
              </p>
            </div>
          </div>
        </div>

        {/* Technician Identity */}
        <div className="p-4 border-b border-slate-100">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/70">
            <div className="w-10 h-10 rounded-full bg-[#1664FF] text-white font-bold flex items-center justify-center shrink-0">
              {profile.avatarChar}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm text-slate-900 truncate">
                  {profile.name}
                </span>
                <span className="text-[11px] font-medium text-[#1664FF] whitespace-nowrap">
                  {profile.role}
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate mt-0.5 tabular-nums">
                {profile.employeeId} · {profile.department}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenScan}
            className="mt-3 w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1664FF] hover:bg-[#1252D6] text-white text-sm font-semibold transition-colors shadow-sm cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
            <span>扫码入项 / 组件识别</span>
          </button>
        </div>

        {/* Primary Sidebar Nav */}
        <nav aria-label="主工作台导航" className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTabId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-blue-50 text-[#1664FF] font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3 whitespace-nowrap">
                  <Icon className="w-5 h-5 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-semibold tabular-nums ${
                      isActive
                        ? 'bg-[#1664FF] text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <div className="pt-3 mt-3 border-t border-slate-100">
            <p className="px-3.5 pb-1.5 text-[11px] font-semibold text-slate-400">
              主管协同工作台
            </p>
            <button
              type="button"
              onClick={() => onNavigate('approval')}
              className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                currentView === 'approval'
                  ? 'bg-blue-50 text-[#1664FF] font-semibold'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-3 whitespace-nowrap">
                <ShieldCheck className="w-5 h-5 shrink-0" />
                <span>主管审批中心</span>
              </span>
              {approvalCount > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-semibold tabular-nums ${
                    currentView === 'approval'
                      ? 'bg-[#1664FF] text-white'
                      : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {approvalCount}
                </span>
              )}
            </button>
          </div>
        </nav>

        {/* Live Running Timer Mini Widget on Desktop */}
        {activeTask && (
          <div className="p-4 border-t border-slate-100 bg-slate-50/70">
            <div className="rounded-xl bg-gradient-to-br from-[#1451D2] to-[#1D4ED8] text-white p-3.5 shadow-sm">
              <div className="flex items-center justify-between text-[11px] text-blue-100">
                <span className="flex items-center gap-1.5 font-medium">
                  <span className="w-2 h-2 rounded-full bg-[#2EE59D]" />
                  正在开工计时
                </span>
                <span className="font-mono-tabular">{activeTask.projectShortCode}</span>
              </div>
              <p className="text-xs font-semibold mt-1.5 line-clamp-1">
                {activeTask.title}
              </p>
              <div className="mt-2 font-mono-tabular text-lg font-bold text-[#2EE59D] tracking-wider">
                {formattedTimer}
              </div>
              <button
                type="button"
                onClick={() => onNavigate('timer')}
                className="mt-2.5 w-full flex items-center justify-center gap-1 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold transition-colors cursor-pointer"
              >
                <span>进入执行计时台</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Cobalt Header Bar (Mobile compact 52px + Desktop contextual breadcrumb header) */}
        <header className="sticky top-0 z-30 bg-[#1664FF] lg:bg-white lg:border-b lg:border-slate-200 text-white lg:text-slate-900">
          <div className="max-w-6xl mx-auto px-4 lg:px-8 h-13 lg:h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              {canGoBack ? (
                <button
                  type="button"
                  onClick={onBack}
                  aria-label="返回上一页"
                  className="min-w-[40px] min-h-[40px] -ml-2 flex items-center justify-center rounded-lg hover:bg-white/15 lg:hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              ) : (
                <div className="lg:hidden w-8 h-8 rounded-lg bg-white text-[#1664FF] font-extrabold text-xs flex items-center justify-center shrink-0">
                  XE
                </div>
              )}

              <div className="min-w-0">
                <h2 className="text-base lg:text-lg font-bold tracking-tight truncate">
                  {pageTitle}
                </h2>
                {currentView === 'home' && (
                  <p className="lg:hidden text-[11px] text-blue-100 truncate">
                    岗位: {profile.role} · {profile.name}
                  </p>
                )}
              </div>
            </div>

            {/* Right Contextual Actions */}
            <div className="flex items-center gap-2 shrink-0">
              {/* Desktop quick actions */}
              <div className="hidden lg:flex items-center gap-3">
                <span className="text-xs text-slate-500 flex items-center gap-1.5">
                  <ClipboardCheck className="w-4 h-4 text-emerald-600" />
                  <span>当前资质: {profile.role}</span>
                </span>
                {currentView !== 'scan' && (
                  <button
                    type="button"
                    onClick={onOpenScan}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <QrCode className="w-3.5 h-3.5 text-[#1664FF]" />
                    <span>组件扫码</span>
                  </button>
                )}
              </div>

              {/* Mobile Mini-Program Capsule */}
              <div className="lg:hidden flex items-center h-7 px-2.5 rounded-full bg-black/20 border border-white/25 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => onNavigate('profile')}
                  aria-label="个人工时与资质"
                  className="flex items-center gap-0.5 text-white/95 cursor-pointer"
                >
                  <span className="w-1 h-1 rounded-full bg-white" />
                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                  <span className="w-1 h-1 rounded-full bg-white" />
                </button>
                <span className="w-px h-3.5 bg-white/30" />
                <button
                  type="button"
                  onClick={onOpenScan}
                  aria-label="快捷扫码"
                  className="w-3.5 h-3.5 rounded-full border-2 border-white flex items-center justify-center cursor-pointer"
                >
                  <span className="w-1 h-1 rounded-full bg-white" />
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 lg:px-8 pt-4 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar (4 tabs, hidden on lg+ and hidden on sub-flows with dedicated sticky CTA) */}
      {currentView !== 'timer' && currentView !== 'interrupt' && (
        <nav
          aria-label="移动端底部导航"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200"
        >
          <div className="grid grid-cols-4 h-16 max-w-lg mx-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTabId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors cursor-pointer ${
                    isActive ? 'text-[#1664FF]' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <div className="relative">
                    <Icon className="w-5 h-5" />
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#1664FF] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-[11px] leading-none whitespace-nowrap ${
                      isActive ? 'font-semibold' : 'font-medium'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
};
