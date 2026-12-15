import React, { useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Lock,
  LogIn,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import { UserAccount } from '../types/mes';
import { authenticateUser, getMenuItemsForUser } from '../utils/mesLogic';

interface LoginViewProps {
  accounts: UserAccount[];
  initialSelectedUserId?: string;
  onLoginSuccess: (user: UserAccount) => void;
  onResetDemoData: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  accounts,
  initialSelectedUserId,
  onLoginSuccess,
  onResetDemoData,
}) => {
  const defaultAccount =
    accounts.find((a) => a.id === initialSelectedUserId) ??
    accounts.find((a) => a.name === '张伟') ??
    accounts[0];

  const [selectedDemoId, setSelectedDemoId] = useState<string>(defaultAccount.id);
  const [identifier, setIdentifier] = useState<string>(defaultAccount.name);
  const [password, setPassword] = useState<string>(defaultAccount.password);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resetNotice, setResetNotice] = useState<string | null>(null);

  const selectedAccount =
    accounts.find((a) => a.id === selectedDemoId) ?? defaultAccount;
  const previewMenus = getMenuItemsForUser(selectedAccount);

  const handleSelectDemoUser = (userId: string) => {
    setSelectedDemoId(userId);
    const matched = accounts.find((a) => a.id === userId);
    if (matched) {
      setIdentifier(matched.name);
      setPassword(matched.password);
      setErrorMsg(null);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = authenticateUser(accounts, identifier, password);
    if (res.error || !res.user) {
      setErrorMsg(res.error || '登录失败，请检查账号和密码');
      return;
    }
    setErrorMsg(null);
    onLoginSuccess(res.user);
  };

  const handleResetClick = () => {
    onResetDemoData();
    setResetNotice('已恢复全部初始演示数据与工时台账记录');
    window.setTimeout(() => setResetNotice(null), 3200);
  };

  return (
    <div className="min-h-screen bg-[#F4F7FB] text-slate-900 flex flex-col">
      {/* Mobile Top Cobalt Brand Strip */}
      <header className="lg:hidden bg-[#1664FF] text-white px-4 py-4 shadow-xs">
        <div className="max-w-md mx-auto flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white text-[#1664FF] font-extrabold text-sm flex items-center justify-center shadow-xs shrink-0">
            XE
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-bold tracking-tight truncate">
              新恩智能工程作业端
            </h1>
            <p className="text-xs text-blue-100 truncate">
              项目任务与工时绩效系统 · 移动端登录
            </p>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-5 sm:py-8 lg:py-12 flex items-center justify-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch">
          {/* Left / Role Menu Preview Column */}
          <section className="order-2 lg:order-1 lg:col-span-6 rounded-2xl bg-gradient-to-br from-[#1664FF] via-[#1353DC] to-[#0E3EB0] text-white p-5 sm:p-7 shadow-md shadow-blue-950/15 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="hidden lg:flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-white text-[#1664FF] font-extrabold text-base flex items-center justify-center shadow-sm shrink-0">
                  XE
                </div>
                <div>
                  <h1 className="text-lg font-bold tracking-tight">
                    新恩智能工程作业端
                  </h1>
                  <p className="text-xs text-blue-100">
                    项目任务与工时绩效系统
                  </p>
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <p className="text-xs font-semibold text-blue-100 inline-flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-[#2EE59D]" />
                  <span>按岗位与角色分配移动端专属菜单</span>
                </p>
                <h2 className="text-xl sm:text-2xl font-bold leading-snug text-balance">
                  一次登录，直达岗位工作台
                </h2>
                <p className="text-xs sm:text-sm text-blue-100/90 leading-relaxed">
                  一线员工专注扫码领工与现场计时，班组主管处理审批与双人复核，管理层与管理员掌控全局产能与权限。
                </p>
              </div>
            </div>

            {/* Dynamic Role Menu Preview Card */}
            <div className="rounded-xl bg-white/12 border border-white/20 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-white text-[#1664FF] font-bold text-sm flex items-center justify-center shrink-0">
                    {selectedAccount.avatarChar}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">
                      {selectedAccount.name} · {selectedAccount.roleGroupLabel}
                    </p>
                    <p className="text-[11px] text-blue-100 truncate tabular-nums">
                      {selectedAccount.employeeId} · {selectedAccount.department}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-[#2EE59D] whitespace-nowrap shrink-0">
                  {previewMenus.length}项专属菜单
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {previewMenus.map((menu) => (
                  <div
                    key={menu.id}
                    className="rounded-lg bg-white/12 border border-white/15 px-3 py-2"
                  >
                    <p className="text-xs font-bold text-white truncate">
                      {menu.mobileLabel}
                    </p>
                    <p className="text-[11px] text-blue-100/85 truncate mt-0.5">
                      {menu.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Right / Login & Quick User Switch Card */}
          <section className="order-1 lg:order-2 lg:col-span-6 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-7 shadow-xs flex flex-col justify-between gap-5">
            <form onSubmit={handleFormSubmit} className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                  账号登录
                </h2>
                <p className="text-xs sm:text-sm text-slate-500">
                  输入姓名、工号或选择下方演示用户进入对应移动端菜单
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="login-identifier"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    工号 / 姓名 / 登录账号
                  </label>
                  <div className="relative">
                    <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-identifier"
                      type="text"
                      value={identifier}
                      onChange={(e) => {
                        setIdentifier(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="例如: 王建国 或 XE-2022-PD02"
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1664FF] focus:border-transparent"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    登录密码 <span className="font-normal text-slate-400">(演示默认: 123)</span>
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-password"
                      type="password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="请输入密码"
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1664FF] focus:border-transparent"
                    />
                  </div>
                </div>
              </div>

              {errorMsg && (
                <p
                  role="alert"
                  className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs font-medium text-rose-700"
                >
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                className="w-full min-h-[46px] py-3 px-4 rounded-xl bg-[#1664FF] hover:bg-[#1252D6] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>登录进入移动端工作台</span>
              </button>
            </form>

            {/* Quick Demo Account Selector & Reset Data (matching user attachment) */}
            <div className="pt-4 border-t border-slate-200/80 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="demo-user-select"
                  className="text-xs font-semibold text-slate-700 flex items-center gap-1.5"
                >
                  <ShieldCheck className="w-4 h-4 text-[#1664FF]" />
                  <span>快速选择演示账号角色</span>
                </label>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  共 {accounts.length} 个账号
                </span>
              </div>

              <select
                id="demo-user-select"
                aria-label="选择演示账号角色"
                value={selectedDemoId}
                onChange={(e) => handleSelectDemoUser(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#1664FF]/60 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1664FF] cursor-pointer"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.selectLabel}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleResetClick}
                  className="w-full min-h-[44px] py-2.5 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4 text-slate-500 shrink-0" />
                  <span>恢复初始演示数据</span>
                </button>

                <button
                  type="button"
                  onClick={() => onLoginSuccess(selectedAccount)}
                  className="w-full min-h-[44px] py-2.5 px-3.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1664FF] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>一键体验 {selectedAccount.name}</span>
                </button>
              </div>

              {resetNotice && (
                <p
                  role="status"
                  className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-medium text-emerald-700 flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{resetNotice}</span>
                </p>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
