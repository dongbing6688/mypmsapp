import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  AiWorkloadForecast,
  ApprovalItem,
  AppView,
  ProcessTask,
  ProjectSummary,
  UserAccount,
} from '../types/mes';
import {
  canUseAiFeature,
  filterTasksAndApprovalsForAiScope,
} from '../utils/mesLogic';

interface AiWorkloadForecastCardProps {
  currentUser: UserAccount;
  projects: ProjectSummary[];
  tasks: ProcessTask[];
  approvals: ApprovalItem[];
  onNavigate: (view: AppView) => void;
}

export const AiWorkloadForecastCard: React.FC<AiWorkloadForecastCardProps> = ({
  currentUser,
  projects,
  tasks,
  approvals,
  onNavigate,
}) => {
  const [forecast, setForecast] = useState<AiWorkloadForecast | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const allowed = canUseAiFeature(currentUser.roleType, 'workload_forecast');

  const scoped = useMemo(
    () =>
      filterTasksAndApprovalsForAiScope(
        currentUser,
        tasks,
        approvals,
        projects
      ),
    [currentUser, tasks, approvals, projects]
  );

  if (!allowed) {
    return null;
  }

  const handleGenerateForecast = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai/workload-forecast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorRoleType: currentUser.roleType,
          actorName: currentUser.name,
          scopeLevel: scoped.scopeLevel,
          projects: scoped.scopedProjects.map((p) => ({
            code: p.code,
            shortCode: p.shortCode,
            name: p.name,
            stage: p.stage,
            pm: p.pm,
          })),
          tasks: scoped.scopedTasks.map((t) => ({
            taskCode: t.taskCode,
            title: t.title,
            projectShortCode: t.projectShortCode,
            componentName: t.componentName,
            requiredRole: t.requiredRole,
            supervisor: t.supervisor,
            quotaHours: t.quotaHours,
            loggedHours: t.loggedHours,
            status: t.status,
            kitPassed: t.kitPassed,
            expectedReleaseDate: t.expectedReleaseDate,
            expectedResumeTime: t.expectedResumeTime,
            suspendReasonDetail: t.suspendReasonDetail,
          })),
          approvalsCount: scoped.scopedApprovals.length,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : `负荷预警生成失败 (${res.status})`
        );
      }
      setForecast(data as AiWorkloadForecast);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'AI 负荷预警请求失败，请稍后重试'
      );
    } finally {
      setLoading(false);
    }
  };

  const overallBadge =
    forecast?.overallRisk === 'high'
      ? {
          text: '高交期/负荷风险',
          cls: 'bg-rose-50 text-rose-700 border-rose-200',
        }
      : forecast?.overallRisk === 'medium'
        ? {
            text: '局部负荷偏高',
            cls: 'bg-amber-50 text-amber-700 border-amber-200',
          }
        : {
            text: '排程整体受控',
            cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          };

  return (
    <section
      data-testid="ai-workload-card"
      className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50/75 via-white to-slate-50 p-4 sm:p-5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-lg bg-[#1664FF] text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h4 className="text-sm sm:text-base font-bold text-slate-900">
              AI 跨项目人手负荷与交期预警
            </h4>
            <p className="text-[11px] text-slate-500">
              权限范围: {scoped.scopeLevel === 'department' ? '管辖工段工序' : '全厂跨项目'}（已纳入 {scoped.scopedTasks.length} 道工序 / {scoped.scopedApprovals.length} 项待审）
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {forecast && (
            <span
              className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${overallBadge.cls}`}
            >
              {overallBadge.text}
            </span>
          )}
          <button
            type="button"
            data-testid="ai-workload-btn"
            disabled={loading}
            onClick={() => void handleGenerateForecast()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1664FF] hover:bg-[#1252D6] disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>
              {loading
                ? '推演中...'
                : forecast
                  ? '刷新预警'
                  : '一键推演交期与负荷'}
            </span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-start justify-between gap-2 text-xs text-amber-900"
        >
          <span className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </span>
          <button
            type="button"
            onClick={() => void handleGenerateForecast()}
            className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
          >
            重试
          </button>
        </div>
      )}

      {forecast ? (
        <div className="space-y-2.5">
          <div className="rounded-xl bg-white border border-blue-100 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs sm:text-sm font-semibold text-slate-900">
              {forecast.headline}
            </p>
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
              <ShieldCheck className="w-3.5 h-3.5 text-[#1664FF]" />
              <span>{forecast.scopeNote}</span>
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5">
            {forecast.risks.map((risk, idx) => (
              <div
                key={`${idx}-${risk.title}`}
                className={`rounded-xl bg-white border p-3 flex flex-col justify-between gap-2.5 ${
                  risk.severity === 'high'
                    ? 'border-rose-200'
                    : 'border-amber-200'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      {risk.title}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                        risk.severity === 'high'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {risk.severity === 'high' ? '紧急' : '关注'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#1664FF] font-semibold flex items-center gap-1">
                    <Users className="w-3 h-3 shrink-0" />
                    <span>
                      {risk.involvedPersonOrRole} · {risk.projectLabel}
                    </span>
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {risk.suggestion}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate(risk.targetView)}
                  className="inline-flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-800 hover:text-[#1664FF] text-xs font-semibold cursor-pointer transition-colors"
                >
                  <span>
                    {risk.targetView === 'approval' ? '直达审批督办' : '查看工序进度'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        !loading &&
        !errorMsg && (
          <p className="text-xs text-slate-500">
            点击右上角「一键推演交期与负荷」，快速识别未来1周跨项目紧缺工种冲突与高风险延期工序，并一键直达处理。
          </p>
        )
      )}
    </section>
  );
};
