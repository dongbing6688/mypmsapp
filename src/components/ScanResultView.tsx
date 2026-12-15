import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  PlayCircle,
  QrCode,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AiHandoffSummary, ComponentUnit, ProcessTask } from '../types/mes';
import {
  buildHandoffContext,
  canClaimProcess,
  formatDurationHM,
  getActiveElapsedSeconds,
} from '../utils/mesLogic';

interface ScanResultViewProps {
  components: ComponentUnit[];
  selectedQr: string;
  onSelectQr: (qr: string) => void;
  tasks: ProcessTask[];
  userRole: string;
  nowMs: number;
  onClaimTask: (taskId: string) => void;
  onOpenTimer: (taskId: string) => void;
  onOpenInterrupt: (taskId: string) => void;
  onResumeWork?: (taskId: string) => void;
}

export const ScanResultView: React.FC<ScanResultViewProps> = ({
  components,
  selectedQr,
  onSelectQr,
  tasks,
  userRole,
  nowMs,
  onClaimTask,
  onOpenTimer,
  onOpenInterrupt,
  onResumeWork,
}) => {
  const [manualInput, setManualInput] = useState('');
  const [scanError, setScanError] = useState<string | null>(null);
  const [handoffBySig, setHandoffBySig] = useState<Record<string, AiHandoffSummary>>({});
  const [handoffLoading, setHandoffLoading] = useState(false);
  const [handoffError, setHandoffError] = useState<string | null>(null);
  const activeAbortRef = useRef<AbortController | null>(null);

  const currentComponent =
    components.find((c) => c.qrCode === selectedQr) ?? components[0];

  const componentTasks = tasks.filter(
    (t) => t.componentQr === currentComponent.qrCode
  );

  const handoffContext = useMemo(
    () => buildHandoffContext(currentComponent, tasks),
    [currentComponent, tasks]
  );

  const currentSummary = handoffBySig[handoffContext.contextSignature] ?? null;

  const fetchHandoffSummary = useCallback(
    async (force = false) => {
      const sig = handoffContext.contextSignature;
      if (!force && handoffBySig[sig]) {
        return;
      }

      if (activeAbortRef.current) {
        activeAbortRef.current.abort();
      }
      const controller = new AbortController();
      activeAbortRef.current = controller;

      setHandoffLoading(true);
      setHandoffError(null);

      try {
        const res = await fetch('/api/ai/handoff-summary', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(handoffContext.requestPayload),
          signal: controller.signal,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(
            typeof data?.error === 'string'
              ? data.error
              : `接力摘要生成失败 (${res.status})`
          );
        }
        setHandoffBySig((prev) => ({
          ...prev,
          [sig]: data as AiHandoffSummary,
        }));
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setHandoffError(
          err instanceof Error ? err.message : 'AI 接力摘要请求失败，请稍后重试'
        );
      } finally {
        if (activeAbortRef.current === controller) {
          setHandoffLoading(false);
        }
      }
    },
    [handoffBySig, handoffContext]
  );

  useEffect(() => {
    if (handoffContext.hasMultiRoundOrInterrupt && !handoffBySig[handoffContext.contextSignature]) {
      void fetchHandoffSummary(false);
    }
    return () => {
      if (activeAbortRef.current) {
        activeAbortRef.current.abort();
      }
    };
  }, [
    handoffContext.contextSignature,
    handoffContext.hasMultiRoundOrInterrupt,
    handoffBySig,
    fetchHandoffSummary,
  ]);

  const handleManualScan = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = manualInput.trim().toUpperCase();
    const matched = components.find((c) => c.qrCode === normalized);
    if (!matched) {
      setScanError(
        `未识别到组件码「${normalized || '空'}」，请尝试 COMP-2026-L1、COMP-2026-HYD 或 COMP-2026-AK1`
      );
      return;
    }
    setScanError(null);
    setHandoffError(null);
    onSelectQr(matched.qrCode);
    setManualInput('');
  };

  const riskBadgeClass =
    currentSummary?.riskLevel === 'high'
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : currentSummary?.riskLevel === 'medium'
        ? 'bg-amber-50 text-amber-700 border-amber-200'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200';

  const riskBadgeText =
    currentSummary?.riskLevel === 'high'
      ? '高风险阻塞'
      : currentSummary?.riskLevel === 'medium'
        ? '交接需核对'
        : '接续正常';

  return (
    <div className="space-y-4">
      {/* Emerald Confirmation Banner */}
      <div className="rounded-xl bg-[#0D9488] text-white px-3 sm:px-4 py-2.5 sm:py-3 flex items-center justify-between gap-2 shadow-sm">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span className="text-[11px] sm:text-sm font-semibold whitespace-nowrap truncate">
            已成功识别组件二维码 ({currentComponent.qrCode})
          </span>
        </div>
        <span className="font-mono-tabular text-[11px] sm:text-xs text-teal-50 whitespace-nowrap shrink-0">
          {currentComponent.scannedAt}
        </span>
      </div>

      {/* Component Switcher & Manual QR Input */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
            <ScanLine className="w-4 h-4 text-[#1664FF]" />
            <span>切换现场组件二维码模拟扫码</span>
          </span>
          <div className="flex flex-wrap gap-1.5">
            {components.map((comp) => {
              const active = comp.qrCode === currentComponent.qrCode;
              return (
                <button
                  key={comp.qrCode}
                  type="button"
                  onClick={() => {
                    setScanError(null);
                    setHandoffError(null);
                    onSelectQr(comp.qrCode);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-mono-tabular font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1664FF] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {comp.qrCode}
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleManualScan} className="flex gap-2">
          <label htmlFor="manual-qr-input" className="sr-only">
            输入组件二维码编号
          </label>
          <input
            id="manual-qr-input"
            type="text"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder="输入或扫码录入组件码，例如 COMP-2026-HYD"
            className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer"
          >
            识别码号
          </button>
        </form>
        {scanError && (
          <p role="alert" className="text-xs text-rose-600 font-medium">
            {scanError}
          </p>
        )}
      </section>

      {/* AI Multi-Round Relay Handoff Summary Card */}
      <section
        data-testid="ai-handoff-card"
        className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50/70 via-white to-slate-50/70 p-4 sm:p-5 space-y-3 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-[#1664FF] text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                AI 现场多轮接力交接摘要
              </h3>
              <p className="text-[11px] text-slate-500 font-mono-tabular">
                已关联 {handoffContext.totalHistoryRounds} 轮打卡记录 ·{' '}
                {handoffContext.interruptedTaskCount} 项中断/挂起状态
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {currentSummary && (
              <span
                className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${riskBadgeClass}`}
              >
                {riskBadgeText}
              </span>
            )}
            <button
              type="button"
              data-testid="ai-handoff-refresh-btn"
              disabled={handoffLoading}
              onClick={() => void fetchHandoffSummary(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-200 bg-white hover:bg-blue-50 text-[#1664FF] text-xs font-semibold disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${handoffLoading ? 'animate-spin' : ''}`}
              />
              <span>
                {handoffLoading
                  ? '汇总中...'
                  : currentSummary
                    ? '刷新摘要'
                    : '生成 AI 接力摘要'}
              </span>
            </button>
          </div>
        </div>

        {handoffLoading && !currentSummary && (
          <div className="rounded-xl bg-white/90 border border-blue-100 p-3.5 space-y-2 animate-pulse">
            <p className="text-xs font-medium text-[#1664FF]">
              正在基于前几轮打卡工时与中断记录生成接力交接摘要...
            </p>
            <div className="h-3 bg-slate-200 rounded w-5/6" />
            <div className="h-3 bg-slate-200 rounded w-2/3" />
          </div>
        )}

        {handoffError && (
          <div
            role="alert"
            className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-start justify-between gap-3"
          >
            <div className="flex items-start gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-900 leading-relaxed">
                {handoffError}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void fetchHandoffSummary(true)}
              className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
            >
              重试
            </button>
          </div>
        )}

        {currentSummary && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-white border border-slate-200/80 p-3">
                <div className="text-[11px] font-bold text-slate-500">
                  前几轮做了什么
                </div>
                <p className="mt-1 text-xs text-slate-800 leading-relaxed">
                  {currentSummary.previousRoundsSummary}
                </p>
              </div>
              <div className="rounded-xl bg-white border border-amber-200/80 p-3">
                <div className="text-[11px] font-bold text-amber-700">
                  上次为什么中断
                </div>
                <p className="mt-1 text-xs text-slate-800 leading-relaxed">
                  {currentSummary.lastInterruptReason}
                </p>
              </div>
              <div className="rounded-xl bg-white border border-rose-200/80 p-3">
                <div className="text-[11px] font-bold text-rose-700">
                  卡在哪个组件/节点
                </div>
                <p className="mt-1 text-xs text-slate-800 leading-relaxed">
                  {currentSummary.stuckComponentOrNode}
                </p>
              </div>
            </div>

            {currentSummary.nextShiftChecklist.length > 0 && (
              <div className="rounded-xl bg-white/90 border border-slate-200/80 px-3 py-2.5">
                <div className="text-[11px] font-bold text-slate-600 mb-1.5">
                  接手开工前核对要点
                </div>
                <ul className="space-y-1">
                  {currentSummary.nextShiftChecklist.map((item, idx) => (
                    <li
                      key={`${idx}-${item}`}
                      className="text-xs text-slate-700 flex items-start gap-1.5"
                    >
                      <span className="text-[#1664FF] font-bold mt-0.5">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {!handoffLoading && !handoffError && !currentSummary && (
          <p className="text-xs text-slate-500">
            点击右上角「生成 AI 接力摘要」，即可自动汇总该组件的历史作业轮次与当前阻塞点。
          </p>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Component Details Card */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 space-y-4">
          <div className="flex items-start gap-3.5">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 text-[#1664FF] font-extrabold text-lg flex items-center justify-center shrink-0">
              {currentComponent.componentCode}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded-md bg-blue-50 text-[#1664FF] text-xs font-mono-tabular font-bold">
                  {currentComponent.projectShortCode}
                </span>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  {currentComponent.componentName}
                </h3>
              </div>
              <p className="text-xs text-slate-600 mt-1.5">
                项目: {currentComponent.projectName}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                客户: {currentComponent.client} · PM: {currentComponent.pm}
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs sm:text-sm">
            <div>
              <span className="text-slate-500">组件预算定额: </span>
              <span className="font-mono-tabular font-bold text-slate-900">
                {currentComponent.budgetQuotaHours.toFixed(1)} h
              </span>
            </div>
            <div>
              <span className="text-slate-500">累计已耗工时: </span>
              <span className="font-mono-tabular font-bold text-[#1664FF]">
                {currentComponent.accumulatedHours.toFixed(1)} h
              </span>
            </div>
          </div>

          {/* One-Machine-One-Code Usage Guide */}
          <div className="rounded-xl bg-blue-50/70 border border-blue-100 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#1664FF]">
              <QrCode className="w-3.5 h-3.5" />
              <span>一机一码使用说明</span>
            </div>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              扫码直接精准锁定所属项目组件，并自动拉取多轮接力交接摘要，减少现场口头交接遗漏。
            </p>
          </div>
        </section>

        {/* Linked Process List (APP-004) */}
        <section className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
              <Cpu className="w-4.5 h-4.5 text-[#1664FF]" />
              <span>该组件挂接工序清单 (APP-004)</span>
            </h3>
            <span className="text-xs text-slate-500">
              当前资质: {userRole}
            </span>
          </div>

          {componentTasks.map((task) => {
            const claimCheck = canClaimProcess(task, userRole);
            const activeSec = getActiveElapsedSeconds(task, nowMs);
            const isRunning = task.status === 'running';
            const isAvailable = task.status === 'available';
            const isSuspended = task.status === 'suspended';
            const isVerifiedOrDone =
              task.status === 'verified' || task.status === 'completed_pending_review';

            return (
              <article
                key={task.id}
                className={`bg-white rounded-2xl p-4 sm:p-5 border transition-colors ${
                  isRunning
                    ? 'border-[#1664FF] shadow-sm'
                    : isSuspended
                      ? 'border-amber-300'
                      : isVerifiedOrDone
                        ? 'border-slate-200/80 opacity-85'
                        : 'border-slate-200/90'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-semibold">
                    {task.sequenceNo}
                  </span>

                  {isRunning && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-[#1664FF] text-xs font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#1664FF]" />
                      <span>本人认领 · 进行中</span>
                    </span>
                  )}
                  {isAvailable && task.kitPassed && (
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
                      前置齐套通过 · 可申领
                    </span>
                  )}
                  {task.status === 'locked' && (
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold">
                      前置未完成 · 锁定中
                    </span>
                  )}
                  {task.status === 'pending_start' && (
                    <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold">
                      已认领 · 待开工
                    </span>
                  )}
                  {isSuspended && (
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold">
                      中断挂起
                    </span>
                  )}
                  {isVerifiedOrDone && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>
                        {task.status === 'verified' ? '已完工复核' : '待双人复核'}
                      </span>
                    </span>
                  )}
                </div>

                <h4 className="mt-2.5 text-sm sm:text-base font-bold text-slate-900">
                  {task.title}
                </h4>

                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  {isRunning
                    ? `定额工时: ${task.quotaHours.toFixed(1)}h · 今日已作业打卡 ${formatDurationHM(activeSec)}`
                    : isVerifiedOrDone
                      ? `核算工时: ${task.loggedHours.toFixed(1)}h / ${task.quotaHours.toFixed(1)}h`
                      : `定额工时: ${task.quotaHours.toFixed(1)}h · 已累计 ${task.loggedHours.toFixed(1)}h · 需${task.requiredRole}资质`}
                </p>

                {isSuspended && task.suspendReasonDetail && (
                  <div className="mt-2.5 rounded-xl bg-amber-50/70 border border-amber-200/80 p-2.5 text-xs text-amber-900 space-y-1">
                    <p>挂起原因: {task.suspendReasonDetail}</p>
                    {task.affectedComponents && task.affectedComponents.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {task.affectedComponents.map((tag) => (
                          <span
                            key={tag}
                            className="px-2 py-0.5 rounded-md bg-white border border-amber-200 text-[11px] font-medium text-amber-800"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Actions Footer */}
                {isRunning && (
                  <div className="mt-4 flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => onOpenInterrupt(task.id)}
                      className="px-4 py-2 rounded-xl border border-amber-400 text-amber-700 bg-amber-50/40 hover:bg-amber-50 text-xs font-semibold cursor-pointer"
                    >
                      登记中断
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenTimer(task.id)}
                      className="px-4 py-2 rounded-xl bg-[#1664FF] hover:bg-[#1252D6] text-white text-xs font-semibold cursor-pointer"
                    >
                      进入计时台
                    </button>
                  </div>
                )}

                {isSuspended && (
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500">
                      预计恢复: {task.expectedResumeTime ?? '待定'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onResumeWork?.(task.id);
                        onOpenTimer(task.id);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <PlayCircle className="w-3.5 h-3.5" />
                      <span>接力恢复开工</span>
                    </button>
                  </div>
                )}

                {isAvailable && (
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-emerald-600">
                      {task.kitMessage} ✓
                    </span>
                    <button
                      type="button"
                      disabled={!claimCheck.allowed}
                      onClick={() => onClaimTask(task.id)}
                      className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        claimCheck.allowed
                          ? 'border border-[#1664FF] text-[#1664FF] hover:bg-blue-50'
                          : 'border border-slate-200 text-slate-400 bg-slate-50 cursor-not-allowed'
                      }`}
                    >
                      {claimCheck.allowed ? '申请认领工序' : '资质不匹配'}
                    </button>
                  </div>
                )}

                {task.status === 'pending_start' && (
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => onOpenTimer(task.id)}
                      className="px-4 py-2 rounded-xl bg-[#1664FF] hover:bg-[#1252D6] text-white text-xs font-semibold cursor-pointer"
                    >
                      点击开工打卡
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </section>
      </div>
    </div>
  );
};

