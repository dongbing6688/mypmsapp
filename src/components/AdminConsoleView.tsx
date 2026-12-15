import React, { useState } from 'react';
import {
  CheckCircle2,
  QrCode,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { ComponentUnit, UserAccount } from '../types/mes';
import { getMenuItemsForUser } from '../utils/mesLogic';

interface AdminConsoleViewProps {
  currentUser: UserAccount;
  accounts: UserAccount[];
  components: ComponentUnit[];
  onSwitchUser: (user: UserAccount) => void;
  onResetDemoData: () => void;
}

type RoleFilter = 'all' | 'supervisors' | 'employees' | 'governance';

export const AdminConsoleView: React.FC<AdminConsoleViewProps> = ({
  currentUser,
  accounts,
  components,
  onSwitchUser,
  onResetDemoData,
}) => {
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  const filteredAccounts = accounts.filter((acc) => {
    if (roleFilter === 'supervisors') {
      return (
        acc.roleType === 'project_lead' ||
        acc.roleType === 'production_supervisor' ||
        acc.roleType === 'electrical_supervisor'
      );
    }
    if (roleFilter === 'employees') {
      return acc.roleType === 'employee';
    }
    if (roleFilter === 'governance') {
      return acc.roleType === 'executive' || acc.roleType === 'admin';
    }
    return true;
  });

  const handleReset = () => {
    onResetDemoData();
    setResetMessage('已恢复初始演示数据，所有任务与审批队列已复位。');
    window.setTimeout(() => setResetMessage(null), 3200);
  };

  return (
    <div className="space-y-4">
      {/* Admin Header Banner */}
      <section className="rounded-2xl bg-gradient-to-br from-[#165CE6] via-[#1249BE] to-[#0D3999] text-white p-5 sm:p-6 shadow-md shadow-blue-950/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-blue-100 font-medium">
            {currentUser.department} · 系统权限与数据治理中心
          </p>
          <h3 className="text-lg sm:text-xl font-bold">
            {currentUser.name} · 角色菜单与账号控制台
          </h3>
          <p className="text-xs text-blue-100/90">
            管理 11 个岗位账号的移动端菜单权限，支持一键切换体验各角色视图。
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white text-[#1664FF] hover:bg-blue-50 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 shadow-sm cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>恢复初始演示数据</span>
        </button>
      </section>

      {resetMessage && (
        <p
          role="status"
          className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs sm:text-sm font-medium text-emerald-700 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{resetMessage}</span>
        </p>
      )}

      {/* Role Filter Tabs */}
      <div
        role="tablist"
        aria-label="账号角色筛选"
        className="bg-white rounded-2xl border border-slate-200/90 grid grid-cols-4 p-1.5 gap-1"
      >
        {(
          [
            { id: 'all', label: `全部 (${accounts.length})` },
            { id: 'supervisors', label: '主管/负责' },
            { id: 'employees', label: '员工 (6)' },
            { id: 'governance', label: '管理/运维' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={roleFilter === tab.id}
            onClick={() => setRoleFilter(tab.id)}
            className={`min-h-[40px] py-2 px-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              roleFilter === tab.id
                ? 'bg-[#1664FF] text-white'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* User Directory & Mobile Menu Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <section className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#1664FF]" />
              <span>系统账号与移动端菜单权限矩阵</span>
            </h4>
            <span className="text-xs text-slate-500 tabular-nums">
              显示 {filteredAccounts.length} 个账号
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredAccounts.map((acc) => {
              const menus = getMenuItemsForUser(acc);
              const isSelf = acc.id === currentUser.id;
              return (
                <div
                  key={acc.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-blue-50 text-[#1664FF] font-bold text-sm flex items-center justify-center shrink-0">
                      {acc.avatarChar}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-slate-900">
                          {acc.name}
                        </span>
                        <span className="text-xs font-semibold text-[#1664FF]">
                          {acc.roleGroupLabel}
                        </span>
                        <span className="text-[11px] text-slate-400 font-mono-tabular">
                          {acc.employeeId}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 truncate">
                        菜单权限: {menus.map((m) => m.mobileLabel).join(' · ')}
                      </p>
                    </div>
                  </div>

                  {isSelf ? (
                    <span className="text-xs font-semibold text-emerald-600 whitespace-nowrap shrink-0">
                      当前登录账号
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSwitchUser(acc)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 hover:border-[#1664FF] hover:text-[#1664FF] text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      切换此账号菜单
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: QR Terminal & Governance Info */}
        <div className="lg:col-span-4 space-y-4">
          <section className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 space-y-3">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <QrCode className="w-4 h-4 text-[#1664FF]" />
              <span>已绑定的工位组件码</span>
            </h4>
            <div className="space-y-2.5">
              {components.map((comp) => (
                <div
                  key={comp.qrCode}
                  className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono-tabular font-bold text-[#1664FF]">
                      {comp.qrCode}
                    </span>
                    <span className="text-emerald-600 font-semibold">正常在线</span>
                  </div>
                  <p className="text-xs font-medium text-slate-800 truncate">
                    {comp.componentName}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 space-y-2.5">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <SlidersHorizontal className="w-4 h-4 text-[#1664FF]" />
              <span>权限隔离策略</span>
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed flex items-start gap-2">
              <Shield className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                一线员工仅开放扫码、领工、执行计时与个人工时模块；主管与项目负责人增设审批中心；管理层与系统管理员独立分配经营看板与治理控制台。
              </span>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
