import React from 'react';
import {
  ArrowLeft,
  BarChart3,
  ChevronRight,
  ClipboardCheck,
  Home,
  ListChecks,
  LogOut,
  PlayCircle,
  QrCode,
  Settings,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  AppView,
  ProcessTask,
  RoleMenuItem,
  UserAccount,
} from '../types/mes';
import { formatDurationHMS, getActiveElapsedSeconds } from '../utils/mesLogic';

interface AppShellProps {
  currentView: AppView;
  pageTitle: string;
  canGoBack: boolean;
  canScan: boolean;
  onBack: () => void;
  onNavigate: (view: AppView) => void;
  onOpenScan: () => void;
  onLogout: () => void;
  currentUser: UserAccount;
  menuItems: RoleMenuItem[];
  activeTask?: ProcessTask;
  nowMs: number;
  claimableCount: number;
  pendingOrRunningCount: number;
  approvalCount: number;
  children: React.ReactNode;
}

function getMenuIcon(viewId: AppView): React.FC<{ className?: string }> {
  switch (viewId) {
    case 'home':
      return Home;
    case 'claim':
      return ListChecks;
    case 'execution':
      return PlayCircle;
    case 'profile':
      return User;
    case 'approval':
      return ShieldCheck;
    case 'executive':
      return BarChart3;
    case 'admin':
      return Settings;
    default:
      return Home;
  }
}

export const AppShell: React.FC<AppShellProps> = ({
  currentView,
  pageTitle,
  canGoBack,
  canScan,
  onBack,
  onNavigate,
  onOpenScan,
  onLogout,
  currentUser,
  menuItems,
  activeTask,
  nowMs,
  claimableCount,
  pendingOrRunningCount,
  approvalCount,
  children,
}) => {
  const getBadgeCount = (badgeType?: RoleMenuItem['badgeType']): number | undefined => {
    if (badgeType === 'claimable') return claimableCount;
    if (badgeType === 'execution') return pendingOrRunningCount;
    if (badgeType === 'approval') return approvalCount;
    return undefined;
  };

  const firstMenuId = menuItems[0]?.id ?? 'home';
  const activeTabId: AppView =
    currentView === 'scan'
      ? 'home'
      : currentView === 'timer' || currentView === 'interrupt'
        ? 'execution'
        : menuItems.some((m) => m.id === currentView)
          ? currentView
          : firstMenuId;

  const activeElapsed = activeTask ? getActiveElapsedSeconds(activeTask, nowMs) : 0;
  const formattedTimer = formatDurationHMS(activeElapsed).formatted;
  const showMobileBottomNav = currentView !== 'timer' && currentView !== 'interrupt';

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

        {/* Logged-in User Identity + Switch Account */}
        <div className="p-4 border-b border-slate-100 space-y-2.5">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/70">
            <div className="w-10 h-10 rounded-full bg-[#1664FF] text-white font-bold flex items-center justify-center shrink-0">
              {currentUser.avatarChar}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm text-slate-900 truncate">
                  {currentUser.name}
                </span>
                <span className="text-[11px] font-medium text-[#1664FF] whitespace-nowrap">
                  {currentUser.roleGroupLabel}
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate mt-0.5 tabular-nums">
                {currentUser.employeeId} · {currentUser.department}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {canScan && (
              <button
                type="button"
                onClick={onOpenScan}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#1664FF] hover:bg-[#1252D6] text-white text-xs font-semibold transition-colors shadow-sm cursor-pointer whitespace-nowrap"
              >
                <QrCode className="w-4 h-4 shrink-0" />
                <span>扫码入项</span>
              </button>
            )}
            <button
              type="button"
              onClick={onLogout}
              className={`${
                canScan ? 'px-3' : 'w-full'
              } py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap`}
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>{canScan ? '切换账号' : '切换账号 / 退出登录'}</span>
            </button>
          </div>
        </div>

        {/* Role-Scoped Sidebar Nav */}
        <nav aria-label="当前角色工作台菜单" className="flex-1 p-3 space-y-1 overflow-y-auto">
          <p className="px-3.5 pb-1.5 text-[11px] font-semibold text-slate-400">
            {currentUser.roleGroupLabel}专属菜单
          </p>
          {menuItems.map((item) => {
            const Icon = getMenuIcon(item.id);
            const isActive = activeTabId === item.id;
            const badge = getBadgeCount(item.badgeType);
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
                {typeof badge === 'number' && badge > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-semibold tabular-nums ${
                      isActive
                        ? 'bg-[#1664FF] text-white'
                        : item.badgeType === 'approval'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Live Running Timer Mini Widget on Desktop (for shopfloor roles) */}
        {activeTask && menuItems.some((m) => m.id === 'execution') && (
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
        {/* Top Cobalt Header Bar */}
        <header className="sticky top-0 z-30 bg-[#1664FF] lg:bg-white lg:border-b lg:border-slate-200 text-white lg:text-slate-900">
          <div className="max-w-6xl mx-auto px-4 lg:px-8 h-13 lg:h-16 flex items-center justify-between gap-3">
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
                {!canGoBack && (
                  <p className="lg:hidden text-[11px] text-blue-100 truncate">
                    {currentUser.name} · {currentUser.roleGroupLabel}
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
                  <span>
                    当前角色: {currentUser.roleGroupLabel} · {currentUser.specialtyRole}
                  </span>
                </span>
                {canScan && currentView !== 'scan' && (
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

              {/* Mobile Switch User / Logout Button */}
              <button
                type="button"
                onClick={onLogout}
                aria-label="切换账号或退出登录"
                className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>切换账号</span>
              </button>
            </div>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 lg:px-8 pt-4 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar (Dynamic per User Role) */}
      {showMobileBottomNav && (
        <nav
          aria-label="移动端底部导航"
          data-testid="mobile-role-nav"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200"
        >
          <div className="grid grid-cols-4 h-16 max-w-lg mx-auto">
            {menuItems.map((item) => {
              const Icon = getMenuIcon(item.id);
              const isActive = activeTabId === item.id;
              const badge = getBadgeCount(item.badgeType);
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
                    {typeof badge === 'number' && badge > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#1664FF] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                        {badge}
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-[11px] leading-none whitespace-nowrap ${
                      isActive ? 'font-semibold' : 'font-medium'
                    }`}
                  >
                    {item.mobileLabel}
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
