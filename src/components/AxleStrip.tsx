import { ArrowDownToLine, ArrowUpFromLine, Trash2 } from 'lucide-react';
import wheelImg from '../assets/wheel.png';
import { GAP_AR, GAP_WIDTH, isFixedGroupGap } from '../lib/engine';
import type { Side, SideConfig } from '../types';

export interface AxleStripHandlers {
  onToggleUp: (index: number) => void;
  onCycleLoad: (index: number) => void;
  onToggleSmall: (index: number) => void;
  onRemoveAxle: (index: number) => void;
  onCycleGap: (index: number) => void;
}

interface Props {
  side: Side;
  config: SideConfig;
  handlers: AxleStripHandlers;
}

export default function AxleStrip({ side, config, handlers }: Props) {
  const { axles, isolated } = config;

  return (
    <div className="nice-scroll overflow-x-auto rounded-xl border border-dashed border-slate-400 bg-slate-50 px-3 py-4">
      <div className="flex min-w-max items-stretch justify-center gap-1">
        {axles.map((axle, i) => {
          const isLast = i === axles.length - 1;
          const isIsolatedAxle = isolated && isLast && axles.length > 1;
          return (
            <div key={axle.id} className="flex items-stretch">
              {/* axle */}
              <div
                className={`axle-in flex w-[104px] flex-col items-center gap-1.5 rounded-xl border-2 bg-white px-2 py-2 shadow-sm transition-colors ${
                  axle.up ? 'border-dashed border-gold bg-gold-bg' : 'border-slate-300'
                }`}
              >
                <div className="flex items-center gap-1 text-[11px] font-bold text-navy">
                  <span
                    className={`inline-block h-2 w-2 rounded-full ${axle.role === 'front' ? 'bg-gold' : 'bg-navy'}`}
                  />
                  {axle.role === 'front' ? 'أمامي' : 'خلفي'} #{i + 1}
                </div>

                <div className="relative" title={axle.up ? 'محور مرفوع' : ''}>
                  <img
                    src={wheelImg}
                    alt="عجلة محور"
                    draggable={false}
                    style={{ width: axle.small ? 52 : 68, height: axle.small ? 52 : 68 }}
                    className={`select-none transition-all duration-300 ${
                      axle.up ? '-translate-y-2 opacity-45 saturate-50' : ''
                    }`}
                  />
                  <span className="absolute -bottom-1 start-1/2 -translate-x-[50%] rounded-full bg-navy px-2 py-px text-[11px] font-extrabold text-white shadow">
                    {axle.load}T
                  </span>
                </div>

                {isIsolatedAxle && (
                  <span className="rounded-full bg-gold px-2 py-px text-[10px] font-bold text-navy">
                    محور معزول
                  </span>
                )}
                {axle.up && (
                  <span className="rounded-full bg-amber-100 px-2 py-px text-[10px] font-bold text-amber-800">
                    مرفوع
                  </span>
                )}

                <div className="mt-1 flex flex-wrap items-center justify-center gap-1">
                  <button
                    type="button"
                    title={axle.up ? 'إنزال المحور' : 'رفع المحور'}
                    onClick={() => handlers.onToggleUp(i)}
                    className={`flex items-center gap-0.5 rounded-md px-1.5 py-1 text-[10px] font-bold transition-colors ${
                      axle.up
                        ? 'bg-amber-500 text-white hover:bg-amber-600'
                        : 'bg-slate-100 text-navy hover:bg-slate-200'
                    }`}
                  >
                    {axle.up ? <ArrowDownToLine size={12} /> : <ArrowUpFromLine size={12} />}
                    {axle.up ? 'إنزال' : 'رفع'}
                  </button>
                  <button
                    type="button"
                    title="تدوير الحمل"
                    onClick={() => handlers.onCycleLoad(i)}
                    className="rounded-md bg-slate-100 px-1.5 py-1 text-[10px] font-bold text-navy transition-colors hover:bg-slate-200"
                  >
                    +T
                  </button>
                  <button
                    type="button"
                    title="عجلات صغيرة"
                    onClick={() => handlers.onToggleSmall(i)}
                    className={`rounded-md px-1.5 py-1 text-[10px] font-bold transition-colors ${
                      axle.small
                        ? 'bg-navy text-white'
                        : 'bg-slate-100 text-navy hover:bg-slate-200'
                    }`}
                  >
                    صغير
                  </button>
                  <button
                    type="button"
                    title="حذف المحور"
                    disabled={axles.length <= 1}
                    onClick={() => handlers.onRemoveAxle(i)}
                    className="rounded-md bg-slate-100 p-1 text-red-600 transition-colors hover:bg-red-100 disabled:opacity-30"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>

              {/* gap connector to next axle */}
              {!isLast && isFixedGroupGap(side, axles, i) && (
                <div
                  title="فاصل ثابت بين المحاور الأمامية والخلفية — ليس خيار تباعد"
                  style={{ width: GAP_WIDTH.LARGE }}
                  className="mx-1 flex shrink-0 flex-col items-center justify-center gap-1 self-center"
                >
                  <span className="h-0 w-full border-t-2 border-dashed border-slate-300" />
                  <span className="whitespace-nowrap rounded bg-slate-100 px-1.5 py-px text-[10px] font-bold text-slate-500">
                    فاصل ثابت
                  </span>
                </div>
              )}
              {!isLast && !isFixedGroupGap(side, axles, i) && (
                <button
                  type="button"
                  title={`التباعد التالي: ${GAP_AR[axle.gap]} — انقر للتغيير`}
                  onClick={() => handlers.onCycleGap(i)}
                  style={{ width: GAP_WIDTH[axle.gap] }}
                  className="group mx-1 flex shrink-0 flex-col items-center justify-center gap-1 self-center"
                >
                  <span
                    className={`h-0 w-full border-t-2 border-dashed transition-colors ${
                      axle.gap === 'NONE'
                        ? 'border-slate-300'
                        : 'border-slate-400 group-hover:border-gold'
                    }`}
                  />
                  <span className="whitespace-nowrap rounded bg-slate-200 px-1.5 py-px text-[10px] font-bold text-navy transition-colors group-hover:bg-gold-bg group-hover:text-amber-800">
                    {GAP_AR[axle.gap]}
                  </span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
