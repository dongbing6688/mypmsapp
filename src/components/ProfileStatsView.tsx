import React, { useState } from 'react';
import {
  Award,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  ProcessTask,
  PunchRecord,
  TechnicianProfile,
  WeeklyDayHours,
} from '../types/mes';
import { computeMonthlySummary, formatDurationHM } from '../utils/mesLogic';

interface ProfileStatsViewProps {
  profile: TechnicianProfile;
  tasks: ProcessTask[];
  weeklyHours: WeeklyDayHours[];
  punchRecords: PunchRecord[];
  extraCommittedHours: number;
  approvalCount: number;
  onOpenApproval: () => void;
}

export const ProfileStatsView: React.FC<ProfileStatsViewProps> = ({
  profile,
  tasks,
  weeklyHours,
  punchRecords,
  extraCommittedHours,
  approvalCount,
  onOpenApproval,
}) => {
  const [selectedDayKey, setSelectedDayKey] = useState<string>('today');
  const [monthFilter, setMonthFilter] = useState<'all' | '2026-11' | '2026-10'>(
    '2026-11'
  );
  const [showCertModal, setShowCertModal] = useState(false);

  const summary = computeMonthlySummary(profile, tasks, extraCommittedHours);
  const maxDayHours = Math.max(10, ...weeklyHours.map((d) => d.hours));

  const filteredPunches =
    monthFilter === 'all'
      ? punchRecords
      : punchRecords.filter((r) => r.monthKey === monthFilter);

  const selectedDay = weeklyHours.find((d) => d.key === selectedDayKey);

  return (
    <div className="space-y-4">
      {/* Technician Identity Strip */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-full bg-[#1664FF] text-white font-bold text-lg flex items-center justify-center shrink-0">
            {profile.avatarChar}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-bold text-slate-900">
                {profile.name}
              </h3>
              <span className="px-2 py-0.5 rounded-md bg-blue-50 text-[#1664FF] text-[11px] font-semibold">
                {profile.role}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 truncate tabular-nums">
              工号: {profile.employeeId} · {profile.department}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowCertModal(true)}
          className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 shrink-0 cursor-pointer"
        >
          <span>核验</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column: Deep Blue Monthly Hero + Weekly Bar Chart (APP-302) */}
        <div className="lg:col-span-6 space-y-4">
          {/* Monthly Effective Hours Hero Card */}
          <section className="rounded-2xl bg-gradient-to-br from-[#165CE6] via-[#1249BE] to-[#0D3999] text-white p-5 sm:p-6 shadow-md shadow-blue-950/15 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs sm:text-sm text-blue-100 font-medium">
                2026年11月 · 累计有效核定工时
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-xs font-semibold text-white tabular-nums">
                <span className="w-1.5 h-1.5 rounded-full bg-[#2EE59D]" />
                <span>达标率 {summary.efficiencyRate.toFixed(1)}%</span>
              </span>
            </div>

            <div>
              <span className="font-mono-tabular text-4xl sm:text-5xl font-bold tracking-tight">
                {summary.totalHours.toFixed(1)}
              </span>
              <span className="text-xs sm:text-sm text-blue-100 ml-2">
                小时 (h)
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/15">
              <div>
                <p className="text-[11px] text-blue-100">出勤天数</p>
                <p className="font-mono-tabular text-base sm:text-lg font-bold mt-0.5">
                  {summary.attendanceDays} <span className="text-xs font-normal">天</span>
                </p>
              </div>
              <div>
                <p className="text-[11px] text-blue-100">已完成工序</p>
                <p className="font-mono-tabular text-base sm:text-lg font-bold mt-0.5">
                  {summary.completedProcesses}{' '}
                  <span className="text-xs font-normal">项</span>
                </p>
              </div>
              <div>
                <p className="text-[11px] text-blue-100">日均作业工时</p>
                <p className="font-mono-tabular text-base sm:text-lg font-bold mt-0.5">
                  {summary.dailyAverage.toFixed(1)}{' '}
                  <span className="text-xs font-normal">h/天</span>
                </p>
              </div>
            </div>
          </section>

          {/* Weekly Distribution Chart (APP-302) */}
          <section className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-[#1664FF]" />
                <span>本周每日作业工时分布 (APP-302)</span>
              </h4>
              <span className="text-xs text-slate-400 tabular-nums">
                基准线: 8.0h
              </span>
            </div>

            <div className="grid grid-cols-7 gap-2 items-end pt-2">
              {weeklyHours.map((day) => {
                const heightPercent = Math.round((day.hours / maxDayHours) * 100);
                const isSelected = selectedDayKey === day.key;
                const barColor = day.isHighlight
                  ? 'bg-[#059669]'
                  : day.hours < 6 && !day.isToday
                    ? 'bg-[#93C5FD]'
                    : 'bg-[#1664FF]';

                return (
                  <button
                    key={day.key}
                    type="button"
                    onClick={() => setSelectedDayKey(day.key)}
                    className="flex flex-col items-center gap-2 group cursor-pointer focus:outline-none"
                  >
                    <span
                      className={`font-mono-tabular text-[11px] font-semibold ${
                        day.isHighlight
                          ? 'text-emerald-600'
                          : day.isToday || isSelected
                            ? 'text-[#1664FF]'
                            : 'text-slate-500'
                      }`}
                    >
                      {day.hours.toFixed(1)}h
                    </span>

                    <div
                      className={`w-full max-w-[34px] h-28 rounded-full bg-slate-100 p-1 flex items-end justify-center transition-all ${
                        isSelected ? 'ring-2 ring-blue-300' : ''
                      }`}
                    >
                      <div
                        className={`w-full rounded-full transition-all ${barColor}`}
                        style={{ height: `${Math.max(18, heightPercent)}%` }}
                      />
                    </div>

                    <span
                      className={`text-xs font-medium ${
                        day.isToday || isSelected
                          ? 'text-[#1664FF] font-bold'
                          : 'text-slate-500'
                      }`}
                    >
                      {day.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {selectedDay && (
              <div className="rounded-xl bg-slate-50 px-3.5 py-2 text-xs text-slate-600 flex items-center justify-between tabular-nums">
                <span>
                  已选日期: <strong className="text-slate-900">{selectedDay.label}</strong>
                </span>
                <span>
                  有效工时 <strong className="font-mono-tabular text-[#1664FF]">{selectedDay.hours.toFixed(1)} h</strong>
                  {selectedDay.hours >= 8 ? ' (已达每日基准)' : ' (作业进行中)'}
                </span>
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Punch Detail Log (APP-304) & Monthly Performance (APP-305) */}
        <div className="lg:col-span-6 space-y-4">
          {/* Punch Logs (APP-304) */}
          <section className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5 whitespace-nowrap">
                <ClipboardList className="w-4 h-4 text-[#1664FF] shrink-0" />
                <span>近期工时打卡明细流水 (APP-304)</span>
              </h4>
              <label htmlFor="month-punch-filter" className="sr-only">
                按月份筛选
              </label>
              <select
                id="month-punch-filter"
                value={monthFilter}
                onChange={(e) =>
                  setMonthFilter(e.target.value as 'all' | '2026-11' | '2026-10')
                }
                className="text-[11px] sm:text-xs font-semibold text-[#1664FF] bg-blue-50/70 rounded-lg px-2 py-1 border border-blue-100 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer shrink-0"
              >
                <option value="2026-11">2026-11</option>
                <option value="2026-10">2026-10</option>
                <option value="all">全部月份</option>
              </select>
            </div>

            <div className="divide-y divide-slate-100">
              {filteredPunches.map((record) => (
                <div
                  key={record.id}
                  className="py-3 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      {record.timeRange}
                    </p>
                    <p className="text-xs sm:text-sm font-bold text-slate-900">
                      {record.taskTitle}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {record.projectLabel}
                    </p>
                  </div>

                  <div className="text-right shrink-0 space-y-1">
                    <p className="font-mono-tabular text-xs font-bold text-slate-900">
                      + {formatDurationHM(record.durationSeconds)}
                    </p>
                    <p
                      className={`text-[11px] font-semibold ${
                        record.statusTone === 'active' ||
                        record.statusTone === 'verified'
                          ? 'text-emerald-600'
                          : record.statusTone === 'interrupt'
                            ? 'text-amber-600'
                            : 'text-slate-500'
                      }`}
                    >
                      {record.statusText}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Monthly Performance Evaluation (APP-305) */}
          <section className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Award className="w-4 h-4 text-amber-500" />
                <span>月度绩效效能评估参考 (APP-305)</span>
              </h4>
              <span className="text-xs text-slate-500 font-medium tabular-nums">
                车间排名: <strong className="text-slate-800">{profile.workshopRank}</strong>
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5 space-y-1">
                <p className="text-xs text-slate-500">定额效率对比</p>
                <p className="font-mono-tabular text-lg sm:text-xl font-bold text-emerald-600">
                  {summary.efficiencyRate.toFixed(1)}%
                </p>
                <p className="text-[11px] text-slate-500">工时利用率优良</p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5 space-y-1">
                <p className="text-xs text-slate-500">异常中断次数</p>
                <p className="font-mono-tabular text-lg sm:text-xl font-bold text-amber-600">
                  {summary.interruptCount}{' '}
                  <span className="text-xs font-normal">次</span>
                </p>
                <p className="text-[11px] text-slate-500">属外协等料(已核销)</p>
              </div>
            </div>
          </section>

          {/* Supervisor Approval Portal Card (APP-401/402) */}
          <button
            type="button"
            onClick={onOpenApproval}
            className="w-full text-left bg-white rounded-2xl border border-slate-200/90 hover:border-[#1664FF] p-4 sm:p-5 flex items-center justify-between gap-3 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1664FF] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-slate-900">
                  主管审批与复核中心 (APP-401/402)
                </p>
                <p className="text-xs text-slate-500 truncate mt-0.5">
                  工序申领派工 · 完工双人复核 · 异常中断协调
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-bold tabular-nums">
                待审批 {approvalCount} 项
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </button>
        </div>
      </div>

      {/* Qualification Verification Modal */}
      {showCertModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cert-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-semibold text-[#1664FF]">
                  车间岗前资质核验档案
                </span>
                <h4
                  id="cert-modal-title"
                  className="text-base font-bold text-slate-900 mt-1"
                >
                  {profile.name} · {profile.employeeId}
                </h4>
              </div>
              <button
                type="button"
                aria-label="关闭资质核验弹窗"
                onClick={() => setShowCertModal(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5">
              {profile.certificates.map((cert) => (
                <div
                  key={cert.code}
                  className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 flex items-start justify-between gap-3"
                >
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-slate-900">
                      {cert.title}
                    </p>
                    <p className="text-[11px] text-slate-500 font-mono-tabular mt-0.5">
                      证书编号: {cert.code} · 有效期至 {cert.validUntil}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>已核验</span>
                  </span>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowCertModal(false)}
              className="w-full py-2.5 rounded-xl bg-[#1664FF] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>核验无误</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
