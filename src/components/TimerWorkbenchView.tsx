import React, { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  History,
  Image as ImageIcon,
  PauseCircle,
  Play,
  Square,
  Timer,
  Trash2,
} from 'lucide-react';
import { PhotoEvidence, ProcessTask } from '../types/mes';
import { formatDurationHMS, getActiveElapsedSeconds } from '../utils/mesLogic';

interface TimerWorkbenchViewProps {
  task: ProcessTask;
  nowMs: number;
  onStartWork: (taskId: string) => void;
  onOpenInterrupt: (taskId: string) => void;
  onFinishSession: (taskId: string) => void;
  onSubmitDoubleReview: (taskId: string) => void;
  onAddPhoto: (taskId: string, photo: PhotoEvidence) => void;
  onRemovePhoto: (taskId: string, photoId: string) => void;
}

const PRESET_PHOTO_LABELS = [
  '轴系对中复核表照',
  '地脚螺栓力矩标记照',
  '传感器护套穿线实拍',
  '工位安全清理验收照',
];

export const TimerWorkbenchView: React.FC<TimerWorkbenchViewProps> = ({
  task,
  nowMs,
  onStartWork,
  onOpenInterrupt,
  onFinishSession,
  onSubmitDoubleReview,
  onAddPhoto,
  onRemovePhoto,
}) => {
  const [confirmMessage, setConfirmMessage] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const isRunning = task.status === 'running';
  const isCompleted =
    task.status === 'completed_pending_review' || task.status === 'verified';
  const elapsedSec = getActiveElapsedSeconds(task, nowMs);

  const handleCapturePhoto = () => {
    if (task.photos.length >= 4) return;
    const nextLabel =
      PRESET_PHOTO_LABELS[task.photos.length % PRESET_PHOTO_LABELS.length];
    const now = new Date();
    const stamp = `${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    const colors = ['#1E40AF', '#0F766E', '#4338CA', '#0369A1'];
    onAddPhoto(task.id, {
      id: `ph-${Date.now()}`,
      label: nextLabel,
      capturedAt: stamp,
      category: 'completion',
      previewColor: colors[task.photos.length % colors.length],
    });
    setPhotoError(null);
  };

  const handleDoubleReviewClick = () => {
    if (task.photos.length === 0) {
      setPhotoError('请至少拍摄上传 1 张现场完工成果留痕照后再申请双人复核。');
      return;
    }
    setPhotoError(null);
    onSubmitDoubleReview(task.id);
    setConfirmMessage('已提交完工确认与留痕照片，等待班组长/质检员双人复核。');
  };

  const isSuspended = task.status === 'suspended';
  const displaySeconds = isCompleted
    ? Math.round(task.loggedHours * 3600)
    : elapsedSec;
  const displayHms = formatDurationHMS(displaySeconds);

  return (
    <div className="space-y-4 pb-24 lg:pb-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column: Task Brief + Live LED Timer */}
        <div className="lg:col-span-7 space-y-4">
          {/* Task Spec Header Card */}
          <section className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="px-2.5 py-1 rounded-md bg-blue-50 text-[#1664FF] text-xs font-mono-tabular font-bold">
                {task.taskCode}
              </span>
              {isRunning ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span>正在开工计时</span>
                </span>
              ) : isCompleted ? (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
                  {task.status === 'verified' ? '双人复核已通过' : '已提交双人复核'}
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-semibold">
                  {isSuspended ? '已中断挂起' : '待开工打卡'}
                </span>
              )}
            </div>

            <div>
              <p className="text-xs text-slate-500">
                {task.projectName} ({task.projectCode})
              </p>
              <h3 className="text-base sm:text-lg font-bold text-slate-900 mt-1">
                {task.componentCode} {task.title}
              </h3>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
              <strong className="font-semibold text-slate-900">作业要求: </strong>
              {task.workRequirement}
            </div>

            <div className="pt-1 flex items-center justify-between text-xs sm:text-sm">
              <span className="text-slate-600">
                核准定额工时:{' '}
                <strong className="font-mono-tabular text-slate-900">
                  {task.quotaHours.toFixed(1)} h
                </strong>
              </span>
              <span className="text-slate-600">
                累计已报工:{' '}
                <strong className="font-mono-tabular text-[#1664FF]">
                  {task.loggedHours.toFixed(1)} h
                </strong>
              </span>
            </div>
          </section>

          {/* Deep Cobalt Blue Digital Timer Console */}
          <section className="rounded-2xl bg-gradient-to-br from-[#165CE6] via-[#134CC6] to-[#0E3B9E] text-white p-5 sm:p-6 shadow-md shadow-blue-950/15 space-y-5">
            <div className="flex items-center justify-center gap-2 text-xs sm:text-sm text-blue-100 font-medium">
              <Timer className="w-4 h-4 text-[#2EE59D] shrink-0" />
              <span>
                {isCompleted ? '本工序累计已报工时长' : '本次连续作业计时'}
              </span>
            </div>

            <div
              data-testid="live-timer-readout"
              className="flex items-center justify-center flex-nowrap whitespace-nowrap gap-2 sm:gap-4 font-mono-tabular font-bold leading-none text-[#2EE59D] text-[clamp(1.875rem,9vw,3rem)] tracking-[0.06em] sm:tracking-[0.1em] select-none"
            >
              <span>{displayHms.hours}</span>
              <span className="text-[#2EE59D]/90" aria-hidden="true">
                :
              </span>
              <span>{displayHms.minutes}</span>
              <span className="text-[#2EE59D]/90" aria-hidden="true">
                :
              </span>
              <span>{displayHms.seconds}</span>
            </div>

            <p className="text-center text-xs text-blue-100/90 tabular-nums">
              {isRunning
                ? `开工打卡时间: ${task.assignedAt || '今日 13:05:22'}`
                : isSuspended
                  ? `当前已中断挂起${
                      task.expectedResumeTime
                        ? ` · 预计恢复: ${task.expectedResumeTime}`
                        : ''
                    }`
                  : isCompleted
                    ? task.status === 'verified'
                      ? `双人复核已通过 · 核定工时 ${task.loggedHours.toFixed(1)} h`
                      : `已提交双人复核 · 待班组长确认 (${task.loggedHours.toFixed(1)} h)`
                    : `待打卡启动计时 · 累计已报工 ${task.loggedHours.toFixed(1)} h`}
            </p>

            {isRunning ? (
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenInterrupt(task.id)}
                  className="min-h-[44px] py-2.5 px-2.5 sm:px-4 rounded-xl bg-white/12 hover:bg-white/20 border border-white/25 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                >
                  <PauseCircle className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>登记中断(缺料)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onFinishSession(task.id);
                    setConfirmMessage('本次作业阶段工时已成功结算入账。');
                  }}
                  className="min-h-[44px] py-2.5 px-2.5 sm:px-4 rounded-xl bg-[#00A86B] hover:bg-[#00945E] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shadow-sm transition-colors cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                  <span>本次作业结束</span>
                </button>
              </div>
            ) : !isCompleted ? (
              <button
                type="button"
                onClick={() => {
                  onStartWork(task.id);
                  setConfirmMessage(null);
                }}
                className="w-full min-h-[44px] py-3 px-4 rounded-xl bg-[#00A86B] hover:bg-[#00945E] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shadow-sm transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span>
                  {isSuspended ? '物料已齐 · 恢复开工计时' : '立即开工打卡并启动计时'}
                </span>
              </button>
            ) : null}

            {confirmMessage && (
              <p
                role="status"
                className="rounded-xl bg-white/15 border border-white/25 px-3.5 py-2 text-xs text-center text-white font-medium"
              >
                {confirmMessage}
              </p>
            )}
          </section>
        </div>

        {/* Right Column: Completion Photos (APP-207) & History Logs (APP-208) */}
        <div className="lg:col-span-5 space-y-4">
          {/* Completion Photos (APP-207) */}
          <section className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-[#1664FF]" />
                <span>现场完工成果留痕拍照 (APP-207)</span>
              </h4>
              <span className="text-xs text-slate-500 tabular-nums">
                已拍 {task.photos.length}/4 张
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {task.photos.map((photo) => (
                <div
                  key={photo.id}
                  className="relative rounded-xl bg-slate-100 border border-slate-200/80 aspect-square p-2 flex flex-col items-center justify-center text-center gap-1.5 group"
                >
                  <span
                    className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center absolute -top-1.5 -right-1.5 shadow-xs"
                    aria-hidden="true"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </span>
                  <ImageIcon className="w-6 h-6 text-slate-400" />
                  <span className="text-[11px] font-medium text-slate-700 leading-tight line-clamp-2">
                    {photo.label}
                  </span>
                  {!isCompleted && (
                    <button
                      type="button"
                      aria-label={`删除照片 ${photo.label}`}
                      onClick={() => onRemovePhoto(task.id, photo.id)}
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity absolute bottom-1.5 right-1.5 p-1 rounded-md bg-white/90 text-rose-600 shadow-xs cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}

              {task.photos.length < 4 && !isCompleted && (
                <button
                  type="button"
                  onClick={handleCapturePhoto}
                  className="rounded-xl border border-dashed border-slate-300 hover:border-[#1664FF] hover:bg-blue-50/40 aspect-square p-2 flex flex-col items-center justify-center gap-1.5 text-slate-500 hover:text-[#1664FF] transition-colors cursor-pointer"
                >
                  <Camera className="w-6 h-6" />
                  <span className="text-[11px] font-medium">拍照补传</span>
                </button>
              )}
            </div>

            {photoError && (
              <p role="alert" className="text-xs text-rose-600 font-medium">
                {photoError}
              </p>
            )}
          </section>

          {/* Session History (APP-208) */}
          <section className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <History className="w-4 h-4 text-[#1664FF]" />
                <span>历史开工结束记录 (APP-208)</span>
              </h4>
              <span className="text-xs text-slate-500 tabular-nums">
                累计 {task.historySessions.length + 2} 次作业
              </span>
            </div>

            {task.historySessions.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">
                暂无历史分段打卡记录，本次为首次开工。
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {task.historySessions.map((item) => (
                  <div
                    key={item.id}
                    className="py-2.5 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p
                        className={`text-xs font-semibold tabular-nums ${
                          item.isInterrupt ? 'text-amber-700' : 'text-slate-900'
                        }`}
                      >
                        {item.dateRange} ({item.statusLabel})
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {item.summary}
                      </p>
                    </div>
                    <span
                      className={`font-mono-tabular text-xs font-bold shrink-0 ${
                        item.isInterrupt ? 'text-amber-600' : 'text-[#1664FF]'
                      }`}
                    >
                      {item.hours.toFixed(1)} h
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Bottom Sticky Double Review CTA */}
      {!isCompleted && (
        <div className="fixed lg:sticky bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 p-3 sm:p-4 lg:rounded-2xl lg:border">
          <div className="max-w-6xl mx-auto">
            <button
              type="button"
              onClick={handleDoubleReviewClick}
              className="w-full py-3.5 px-5 rounded-xl bg-[#1664FF] hover:bg-[#1252D6] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4.5 h-4.5" />
              <span>提交任务完工确认 (申请双人复核)</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
