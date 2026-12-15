import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AiApprovalAssist,
  ApprovalItem,
  ApprovalTab,
  ProcessTask,
  SupervisorProfile,
  UserAccount,
} from '../types/mes';
import {
  canUseAiFeature,
  filterApprovalsByTab,
  getAiScopeLevel,
  getApprovalCounts,
  validateRejectReason,
} from '../utils/mesLogic';

interface SupervisorApprovalViewProps {
  supervisor: SupervisorProfile;
  currentUser: UserAccount;
  tasks: ProcessTask[];
  approvals: ApprovalItem[];
  onApprove: (approvalId: string) => void;
  onReject: (approvalId: string, reason: string) => void;
}

export const SupervisorApprovalView: React.FC<SupervisorApprovalViewProps> = ({
  supervisor,
  currentUser,
  tasks,
  approvals,
  onApprove,
  onReject,
}) => {
  const [activeTab, setActiveTab] = useState<ApprovalTab>('claim');
  const [rejectTarget, setRejectTarget] = useState<ApprovalItem | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);

  const [assistById, setAssistById] = useState<Record<string, AiApprovalAssist>>({});
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [errorById, setErrorById] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const counts = getApprovalCounts(approvals);
  const visibleItems = filterApprovalsByTab(approvals, activeTab);
  const aiAllowed = canUseAiFeature(currentUser.roleType, 'approval_assist');
  const scopeLevel = getAiScopeLevel(currentUser.roleType);

  const handleRequestAssist = async (item: ApprovalItem) => {
    setLoadingId(item.id);
    setErrorById((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });

    const linkedTask = item.linkedTaskId
      ? tasks.find((t) => t.id === item.linkedTaskId)
      : undefined;

    try {
      const res = await fetch('/api/ai/approval-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorRoleType: currentUser.roleType,
          actorName: currentUser.name,
          approval: item,
          linkedTask: linkedTask
            ? {
                taskCode: linkedTask.taskCode,
                quotaHours: linkedTask.quotaHours,
                loggedHours: linkedTask.loggedHours,
                kitPassed: linkedTask.kitPassed,
                kitMessage: linkedTask.kitMessage,
                photosCount: linkedTask.photos.length,
                suspendReasonDetail: linkedTask.suspendReasonDetail,
                affectedComponents: linkedTask.affectedComponents,
              }
            : null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : `AI 审批助手调用失败 (${res.status})`
        );
      }
      setAssistById((prev) => ({
        ...prev,
        [item.id]: data as AiApprovalAssist,
      }));
    } catch (err) {
      setErrorById((prev) => ({
        ...prev,
        [item.id]:
          err instanceof Error ? err.message : 'AI 审批助手暂时不可用，请重试',
      }));
    } finally {
      setLoadingId((prev) => (prev === item.id ? null : prev));
    }
  };

  const handleCopyMessage = async (approvalId: string, msg: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(msg);
      }
    } catch {
      // Clipboard may be restricted in headless contexts; visual confirmation still acknowledges action
    }
    setCopiedId(approvalId);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === approvalId ? null : prev));
    }, 2200);
  };

  const handleConfirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    const err = validateRejectReason(rejectReason);
    if (err) {
      setRejectError(err);
      return;
    }
    onReject(rejectTarget.id, rejectReason.trim());
    setRejectTarget(null);
    setRejectReason('');
    setRejectError(null);
  };

  return (
    <div className="space-y-4">
      {/* Supervisor Profile Header Card */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-full bg-[#1664FF] text-white font-bold text-lg flex items-center justify-center shrink-0">
            {supervisor.avatarChar}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-bold text-slate-900">
                {supervisor.name}
              </h3>
              <span className="px-2 py-0.5 rounded-md bg-blue-50 text-[#1664FF] text-[11px] font-semibold whitespace-nowrap">
                {supervisor.title}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {supervisor.scope}
            </p>
          </div>
        </div>

        <div className="text-right shrink-0">
          <p className="text-[11px] text-slate-500">待审批合计</p>
          <p className="font-mono-tabular text-xl font-bold text-amber-500 leading-tight mt-0.5">
            {counts.total}{' '}
            <span className="text-xs font-normal text-slate-500">项</span>
          </p>
        </div>
      </section>

      {/* 3 Segmented Underline Tabs */}
      <div
        role="tablist"
        aria-label="主管审批分类"
        className="bg-white rounded-2xl border border-slate-200/90 grid grid-cols-3 px-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'claim'}
          onClick={() => setActiveTab('claim')}
          className={`relative min-h-[46px] py-3 px-1 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer flex items-center justify-center gap-1 ${
            activeTab === 'claim'
              ? 'text-[#1664FF]'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <span>工序申领</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[11px] leading-none tabular-nums ${
              activeTab === 'claim'
                ? 'bg-blue-100 text-[#1664FF]'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {counts.claim}
          </span>
          {activeTab === 'claim' && (
            <span
              aria-hidden="true"
              className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 sm:w-16 h-0.5 rounded-full bg-[#1664FF]"
            />
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'review'}
          onClick={() => setActiveTab('review')}
          className={`relative min-h-[46px] py-3 px-1 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer flex items-center justify-center gap-1 ${
            activeTab === 'review'
              ? 'text-[#1664FF]'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <span>完工复核</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[11px] leading-none tabular-nums ${
              activeTab === 'review'
                ? 'bg-blue-100 text-[#1664FF]'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {counts.review}
          </span>
          {activeTab === 'review' && (
            <span
              aria-hidden="true"
              className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 sm:w-16 h-0.5 rounded-full bg-[#1664FF]"
            />
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'interrupt'}
          onClick={() => setActiveTab('interrupt')}
          className={`relative min-h-[46px] py-3 px-1 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer flex items-center justify-center gap-1 ${
            activeTab === 'interrupt'
              ? 'text-[#1664FF]'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <span>中断与更正</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[11px] leading-none tabular-nums ${
              activeTab === 'interrupt'
                ? 'bg-blue-100 text-[#1664FF]'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {counts.interrupt}
          </span>
          {activeTab === 'interrupt' && (
            <span
              aria-hidden="true"
              className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 sm:w-16 h-0.5 rounded-full bg-[#1664FF]"
            />
          )}
        </button>
      </div>

      {/* System Pre-check & AI Scope Banner */}
      <div className="rounded-xl bg-blue-50/90 border border-blue-200/80 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-blue-900">
        <span className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#1664FF] shrink-0" />
          <span>系统已自动校验申请人岗位资质与前置齐套状态。</span>
        </span>
        <span className="text-[11px] font-semibold text-[#1664FF] bg-white/80 px-2 py-0.5 rounded-md border border-blue-200/70">
          AI 权限视角: {scopeLevel === 'department' ? '本专业工段' : '项目/全局督办'}
        </span>
      </div>

      {/* Approval Cards Grid */}
      {visibleItems.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
          <p className="text-sm font-semibold text-slate-700">
            当前分类下暂无待审批事项
          </p>
          <p className="text-xs text-slate-500">
            所有待办审批已处理完毕，可切换其他标签查看。
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visibleItems.map((item) => {
            const avatarBg =
              item.applicantAvatarColor === 'indigo'
                ? 'bg-indigo-600'
                : item.applicantAvatarColor === 'emerald'
                  ? 'bg-emerald-600'
                  : 'bg-[#1664FF]';

            const approveButtonLabel =
              item.tab === 'claim'
                ? '同意派工'
                : item.tab === 'review'
                  ? '双人复核通过'
                  : '核准挂起并调度';

            const rejectButtonLabel =
              item.tab === 'claim'
                ? '驳回退回'
                : item.tab === 'review'
                  ? '核验退回'
                  : '退回整改';

            const assist = assistById[item.id];
            const assistErr = errorById[item.id];
            const isLoading = loadingId === item.id;

            const recBadge =
              assist?.reviewRecommendation === 'approve'
                ? {
                    text: 'AI 核验建议: 可放行',
                    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                  }
                : assist?.reviewRecommendation === 'reject_suggested'
                  ? {
                      text: 'AI 核验建议: 建议退回补正',
                      cls: 'bg-rose-50 text-rose-700 border-rose-200',
                    }
                  : {
                      text: 'AI 核验建议: 需协调确认',
                      cls: 'bg-amber-50 text-amber-700 border-amber-200',
                    };

            return (
              <article
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between gap-3.5"
              >
                <div className="space-y-3">
                  {/* Top Row: Code + Pending Badge */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-md bg-blue-50 text-[#1664FF] text-xs font-mono-tabular font-semibold">
                      {item.approvalCode}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold">
                      {item.tab === 'review'
                        ? '待双人复核 (APP-402)'
                        : item.tab === 'interrupt'
                          ? '异常挂起待协调'
                          : '待主管审批'}
                    </span>
                  </div>

                  {/* Applicant Subcard */}
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-full ${avatarBg} text-white font-bold text-sm flex items-center justify-center shrink-0`}
                      >
                        {item.applicantAvatarChar}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                          {item.applicantName} · {item.applicantRole}
                        </p>
                        <p
                          className={`text-[11px] font-medium truncate mt-0.5 ${
                            item.tab === 'interrupt'
                              ? 'text-amber-700'
                              : 'text-emerald-600'
                          }`}
                        >
                          {item.qualificationNote}
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">
                      {item.submittedAgo}
                    </span>
                  </div>

                  {/* Task Title & Project */}
                  <div>
                    <h4 className="text-sm sm:text-base font-bold text-slate-900">
                      {item.title}
                    </h4>
                    <p className="text-xs text-slate-500 mt-1">
                      {item.projectLabel}
                    </p>
                  </div>

                  {/* Specs Row */}
                  <div className="flex items-center justify-between text-xs sm:text-sm text-slate-600">
                    <span>
                      定额工时:{' '}
                      <strong className="font-mono-tabular text-slate-900">
                        {item.quotaHours.toFixed(1)} h
                      </strong>
                    </span>
                    <span>
                      归属阶段:{' '}
                      <strong className="text-slate-900 font-medium">
                        {item.stageLabel}
                      </strong>
                    </span>
                  </div>

                  {/* Verification / Interrupt Summary Box */}
                  <div
                    className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs ${
                      item.checkPassed
                        ? 'bg-emerald-50/90 border-emerald-200/70'
                        : 'bg-amber-50/90 border-amber-200/70'
                    }`}
                  >
                    <span
                      className={`font-medium flex items-center gap-1.5 ${
                        item.checkPassed ? 'text-emerald-800' : 'text-amber-900'
                      }`}
                    >
                      {item.checkPassed ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      )}
                      <span>{item.checkSummary}</span>
                    </span>
                    <span
                      className={`font-semibold whitespace-nowrap shrink-0 ${
                        item.checkPassed ? 'text-emerald-600' : 'text-amber-700'
                      }`}
                    >
                      {item.checkBadgeText}
                    </span>
                  </div>

                  {/* AI Verification & Urging Helper Strip */}
                  {aiAllowed && (
                    <div className="space-y-2">
                      <button
                        type="button"
                        data-testid={`ai-assist-btn-${item.id}`}
                        disabled={isLoading}
                        onClick={() => void handleRequestAssist(item)}
                        className="w-full py-2 px-3 rounded-xl border border-blue-200 bg-blue-50/60 hover:bg-blue-50 text-[#1664FF] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>
                          {isLoading
                            ? 'AI 正在生成核验要点与催办话术...'
                            : assist
                              ? '重新生成 AI 核验与催办话术'
                              : item.tab === 'interrupt'
                                ? 'AI 异常分析 + 一键生成催办话术'
                                : 'AI 辅助核验要点 + 生成沟通话术'}
                        </span>
                      </button>

                      {assistErr && (
                        <div
                          role="alert"
                          className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900 flex items-start gap-2"
                        >
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                          <span>{assistErr}</span>
                        </div>
                      )}

                      {assist && (
                        <div
                          data-testid={`ai-assist-panel-${item.id}`}
                          className="rounded-xl border border-blue-200 bg-gradient-to-br from-blue-50/65 via-white to-slate-50 p-3 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${recBadge.cls}`}
                            >
                              {recBadge.text}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              仍需主管人工点击确认留痕
                            </span>
                          </div>

                          <ul className="space-y-1">
                            {assist.reviewPoints.map((pt, i) => (
                              <li
                                key={`${i}-${pt}`}
                                className="text-xs text-slate-700 flex items-start gap-1.5"
                              >
                                <span className="text-[#1664FF] font-bold">•</span>
                                <span>{pt}</span>
                              </li>
                            ))}
                          </ul>

                          {/* Ready-to-copy WeChat/DingTalk message */}
                          <div className="rounded-lg bg-white border border-slate-200/80 p-2.5 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold text-slate-600">
                                一键催办话术 · 发送给：{assist.urgingRecipient}
                              </span>
                              <button
                                type="button"
                                data-testid={`copy-urging-btn-${item.id}`}
                                onClick={() =>
                                  void handleCopyMessage(item.id, assist.urgingMessage)
                                }
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                                  copiedId === item.id
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-900 hover:bg-slate-800 text-white'
                                }`}
                              >
                                {copiedId === item.id ? (
                                  <>
                                    <Check className="w-3 h-3" />
                                    <span>已复制</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    <span>复制话术</span>
                                  </>
                                )}
                              </button>
                            </div>
                            <p
                              data-testid={`urging-msg-${item.id}`}
                              className="text-xs text-slate-800 leading-relaxed"
                            >
                              {assist.urgingMessage}
                            </p>
                          </div>

                          {assist.nextActionTip && (
                            <p className="text-[11px] text-slate-500">
                              处置提示: {assist.nextActionTip}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setRejectTarget(item);
                      setRejectReason('');
                      setRejectError(null);
                    }}
                    className="py-2.5 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <X className="w-4 h-4 text-slate-500" />
                    <span>{rejectButtonLabel}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onApprove(item.id)}
                    className="py-2.5 px-3 rounded-xl bg-[#1664FF] hover:bg-[#1252D6] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{approveButtonLabel}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onSubmit={handleConfirmReject}
            className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-mono-tabular font-semibold text-rose-600">
                  {rejectTarget.approvalCode} · 驳回退回
                </span>
                <h4
                  id="reject-modal-title"
                  className="text-base font-bold text-slate-900 mt-1"
                >
                  填写驳回退回意见
                </h4>
              </div>
              <button
                type="button"
                aria-label="关闭驳回弹窗"
                onClick={() => setRejectTarget(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600">
              退回给申请人 <strong>{rejectTarget.applicantName}</strong> 处理「
              {rejectTarget.title}」
            </p>

            <div>
              <label
                htmlFor="reject-reason-input"
                className="block text-xs font-semibold text-slate-800 mb-1.5"
              >
                驳回原因说明 (必填)
              </label>
              <textarea
                id="reject-reason-input"
                rows={3}
                value={rejectReason}
                onChange={(e) => {
                  setRejectReason(e.target.value);
                  if (rejectError) setRejectError(null);
                }}
                placeholder="例如: 请补充百分表打表实测读数照片后重新提交"
                className="w-full rounded-xl border border-slate-200 p-3 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {rejectError && (
                <p role="alert" className="text-xs font-semibold text-rose-600 mt-1.5">
                  {rejectError}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                确认驳回
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
