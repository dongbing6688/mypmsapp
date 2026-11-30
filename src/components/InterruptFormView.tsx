import React, { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Image as ImageIcon,
  PauseCircle,
} from 'lucide-react';
import { INTERRUPT_CATEGORIES } from '../data/seedData';
import {
  InterruptCategoryId,
  PhotoEvidence,
  ProcessTask,
} from '../types/mes';
import {
  formatDurationHM,
  getActiveElapsedSeconds,
  SuspendPayload,
  validateInterruptPayload,
} from '../utils/mesLogic';

interface InterruptFormViewProps {
  task: ProcessTask;
  technicianName: string;
  nowMs: number;
  onCancel: () => void;
  onSubmitInterrupt: (taskId: string, payload: SuspendPayload) => void;
  onAddPhoto: (taskId: string, photo: PhotoEvidence) => void;
}

const QUICK_REASONS = [
  '缺4颗M16高强定位销钉，采购已在外协厂催货',
  '待行车空出后重新吊装主轴承座',
  '图纸尺寸公差需周工现场技术确认',
];

export const InterruptFormView: React.FC<InterruptFormViewProps> = ({
  task,
  technicianName,
  nowMs,
  onCancel,
  onSubmitInterrupt,
  onAddPhoto,
}) => {
  const [category, setCategory] =
    useState<InterruptCategoryId>('material_missing');
  const [detail, setDetail] = useState('');
  const [expectedResumeTime, setExpectedResumeTime] = useState('明日 09:00');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const elapsedSec = getActiveElapsedSeconds(task, nowMs);
  const interruptPhotos = task.photos.filter(
    (p) => p.category === 'interrupt'
  );
  const displayedPhotos =
    interruptPhotos.length > 0
      ? interruptPhotos
      : [
          {
            id: 'default-int-ph',
            label: '缺销孔位实拍',
            capturedAt: '11-19 14:40',
            category: 'interrupt' as const,
            previewColor: '#B45309',
          },
        ];

  const handleAddScenePhoto = () => {
    if (displayedPhotos.length >= 3) return;
    onAddPhoto(task.id, {
      id: `int-ph-${Date.now()}`,
      label: `现场异常实拍 ${displayedPhotos.length + 1}`,
      capturedAt: '刚刚',
      category: 'interrupt',
      previewColor: '#D97706',
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: SuspendPayload = {
      category,
      detail,
      expectedResumeTime,
    };
    const validationError = validateInterruptPayload(payload);
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }
    setErrorMsg(null);
    onSubmitInterrupt(task.id, payload);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pb-20">
      {/* Task Context Card */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="px-2.5 py-0.5 rounded-md bg-blue-50 text-[#1664FF] text-xs font-mono-tabular font-semibold">
            {task.projectShortCode} · {task.componentName}
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold">
            计时暂扣 · 待登记
          </span>
        </div>

        <h3 className="text-sm sm:text-base font-bold text-slate-900">
          {task.title}
        </h3>

        <div className="pt-1 flex items-center justify-between text-xs text-slate-600 tabular-nums">
          <span>
            本次已计工时:{' '}
            <strong className="font-mono-tabular text-slate-900">
              {formatDurationHM(elapsedSec)}
            </strong>
          </span>
          <span>执行技师: {technicianName}</span>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Category Selection (2x2 Grid) */}
        <section className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs sm:text-sm font-bold text-slate-900">
              <span className="text-rose-500 mr-1">*</span>中断分类 (必选)
            </h4>
            <span className="text-xs text-slate-400">将推送对应主管协调</span>
          </div>

          <div
            role="radiogroup"
            aria-label="中断分类"
            className="grid grid-cols-2 gap-2.5"
          >
            {INTERRUPT_CATEGORIES.map((opt) => {
              const selected = category === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setCategory(opt.id)}
                  className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#1664FF] bg-blue-50/40 ring-1 ring-[#1664FF]'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className={`text-xs sm:text-sm font-bold ${
                        selected ? 'text-[#1664FF]' : 'text-slate-800'
                      }`}
                    >
                      {opt.title}
                    </span>
                    <span
                      className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                        selected
                          ? 'bg-[#1664FF] text-white'
                          : 'border border-slate-300 bg-white'
                      }`}
                    >
                      {selected && <CheckCircle2 className="w-3 h-3" />}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {opt.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Detailed Description + Resume Time + Photo Upload */}
        <div className="lg:col-span-6 space-y-4">
          <section className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 space-y-3">
            <label
              htmlFor="interrupt-detail-input"
              className="block text-xs sm:text-sm font-bold text-slate-900"
            >
              <span className="text-rose-500 mr-1">*</span>中断详细情况说明
            </label>

            <textarea
              id="interrupt-detail-input"
              rows={3}
              value={detail}
              onChange={(e) => {
                setDetail(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="例如: 缺4颗M16高强定位销钉，采购已在外协厂催货；待行车空出后重新吊装..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs sm:text-sm text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />

            {/* Quick Template Chips */}
            <div className="flex flex-wrap gap-1.5">
              {QUICK_REASONS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setDetail(preset);
                    setErrorMsg(null);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] text-slate-600 transition-colors cursor-pointer text-left"
                >
                  + {preset}
                </button>
              ))}
            </div>

            {errorMsg && (
              <p role="alert" className="text-xs font-semibold text-rose-600">
                {errorMsg}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label
                  htmlFor="resume-time-select"
                  className="block text-[11px] text-slate-500 mb-1"
                >
                  预计停滞恢复时间
                </label>
                <select
                  id="resume-time-select"
                  value={expectedResumeTime}
                  onChange={(e) => setExpectedResumeTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="2小时内">2小时内</option>
                  <option value="今日 17:30">今日 17:30</option>
                  <option value="明日 09:00">明日 09:00</option>
                  <option value="待采购通知">待采购通知</option>
                </select>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500 mb-1">
                  对接协调主管
                </span>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm font-medium text-slate-800 truncate">
                  {task.supervisor} (项目负责人)
                </div>
              </div>
            </div>
          </section>

          <section className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                现场状态拍照留痕 (可选)
              </h4>
              <span className="text-xs text-slate-500 tabular-nums">
                已选 {displayedPhotos.length}/3 张
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {displayedPhotos.map((ph) => (
                <div
                  key={ph.id}
                  className="relative rounded-xl bg-slate-100 border border-slate-200/80 aspect-square p-2 flex flex-col items-center justify-center text-center gap-1"
                >
                  <span
                    className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center absolute -top-1.5 -right-1.5"
                    aria-hidden="true"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                  </span>
                  <ImageIcon className="w-5 h-5 text-slate-400" />
                  <span className="text-[11px] text-slate-600 line-clamp-2">
                    {ph.label}
                  </span>
                </div>
              ))}

              {displayedPhotos.length < 3 && (
                <button
                  type="button"
                  onClick={handleAddScenePhoto}
                  className="rounded-xl border border-dashed border-slate-300 hover:border-[#1664FF] hover:bg-blue-50/40 aspect-square p-2 flex flex-col items-center justify-center gap-1 text-slate-500 hover:text-[#1664FF] cursor-pointer"
                >
                  <Camera className="w-5 h-5" />
                  <span className="text-[11px] font-medium">添加现场照</span>
                </button>
              )}
            </div>
          </section>
        </div>
      </div>

      <p className="text-xs text-slate-500 leading-relaxed px-1">
        *提示: 提交中断后，本次连续计时将即时归集记入有效工时并挂起，任务恢复后可在“我的任务执行”中一键恢复开工。
      </p>

      {/* Bottom Action Bar */}
      <div className="fixed lg:sticky bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 p-3 sm:p-4 lg:rounded-2xl lg:border">
        <div className="max-w-6xl mx-auto grid grid-cols-3 gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="col-span-1 py-3 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold cursor-pointer"
          >
            取消返回
          </button>
          <button
            type="submit"
            className="col-span-2 py-3 px-4 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <PauseCircle className="w-4 h-4" />
            <span>确认上报并挂起工序</span>
          </button>
        </div>
      </div>
    </form>
  );
};
