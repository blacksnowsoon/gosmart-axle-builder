import { AlertTriangle, CheckCircle2, Minus, Plus, XCircle } from 'lucide-react';
import { SIDE_AR } from '../lib/engine';
import type { AxleRole, AxleRule, RuleBook, Side, SideConfig, SideMatch } from '../types';
import AxleStrip, { type AxleStripHandlers } from './AxleStrip';

interface Props {
  side: Side;
  config: SideConfig;
  match: SideMatch;
  book: RuleBook;
  stripHandlers: AxleStripHandlers;
  onApplyRule: (side: Side, rule: AxleRule) => void;
  onAddAxle: (side: Side, role: AxleRole) => void;
  onRemoveLastAxle: (side: Side) => void;
  onToggleIsolated: (side: Side, value: boolean) => void;
  onSelectByTons: (side: Side, tons: number) => void;
}

export default function AxleSideCard({
  side,
  config,
  match,
  book,
  stripHandlers,
  onApplyRule,
  onAddAxle,
  onRemoveLastAxle,
  onToggleIsolated,
  onSelectByTons,
}: Props) {
  const sideRules = book.rules.filter((r) => r.side === side);
  const uniqueTons = [...new Set(sideRules.map((r) => r.tons))].sort((a, b) => a - b);
  const { summary, status, activeRule, candidates } = match;

  const statusPill =
    status === 'exact' ? (
      <span className="rounded-full bg-emerald-600 px-3 py-1 font-mono text-xs font-bold text-white">
        {activeRule?.rule_id}
      </span>
    ) : status === 'collision' ? (
      <span className="rounded-full bg-amber-500 px-3 py-1 text-xs font-bold text-white">
        تعارض ({candidates.length})
      </span>
    ) : (
      <span className="rounded-full bg-red-600 px-3 py-1 font-mono text-xs font-bold text-white">
        UNMAPPED
      </span>
    );

  return (
    <section className="rounded-2xl border border-slate-300 bg-white p-4 shadow-sm sm:p-5">
      {/* header */}
      <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
        <h2 className="text-base font-extrabold text-navy sm:text-lg">
          {SIDE_AR[side]} <span className="font-mono text-sm text-slate-400">({side})</span>
        </h2>
        {statusPill}
      </div>

      {/* all presets for this side */}
      <div className="mb-3 flex flex-wrap gap-1.5">
        {sideRules.map((r) => (
          <button
            key={r.rule_id}
            type="button"
            onClick={() => onApplyRule(side, r)}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-all ${
              activeRule?.rule_id === r.rule_id
                ? 'border-navy bg-navy text-white shadow'
                : 'border-slate-300 bg-white text-navy hover:border-gold hover:bg-gold-bg'
            }`}
          >
            {r.tons}T · {r.total_axles} محور
            {r.up_axles > 0 && <span className="opacity-70"> · {r.up_axles} مرفوع</span>}
          </button>
        ))}
      </div>

      {/* manual controls */}
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <button
          type="button"
          onClick={() => onAddAxle(side, 'front')}
          className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-navy transition-colors hover:border-gold hover:bg-gold-bg"
        >
          <Plus size={14} /> أمامي
        </button>
        <button
          type="button"
          onClick={() => onAddAxle(side, 'rear')}
          className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-navy transition-colors hover:border-gold hover:bg-gold-bg"
        >
          <Plus size={14} /> خلفي
        </button>
        <button
          type="button"
          onClick={() => onRemoveLastAxle(side)}
          disabled={config.axles.length <= 1}
          className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-navy transition-colors hover:bg-red-50 disabled:opacity-40"
        >
          <Minus size={14} /> حذف آخر محور
        </button>

        <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-navy">
          <input
            type="checkbox"
            checked={config.isolated}
            onChange={(e) => onToggleIsolated(side, e.target.checked)}
            className="h-4 w-4 accent-[#c99a2e]"
          />
          محور معزول (isolated)
        </label>

        <select
          value=""
          onChange={(e) => {
            if (e.target.value) onSelectByTons(side, Number(e.target.value));
          }}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-navy outline-none focus:border-gold"
        >
          <option value="">اختيار سريع بالحمولة...</option>
          {uniqueTons.map((t) => (
            <option key={t} value={t}>
              {t} طن
            </option>
          ))}
        </select>
      </div>

      {/* visual builder */}
      <AxleStrip side={side} config={config} handlers={stripHandlers} />

      {/* outcome */}
      <div className="mt-3 rounded-xl bg-slate-100 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs font-bold text-slate-500">الحمولة: </span>
            <span className="text-2xl font-black text-navy">{summary.total} طن</span>
            <span className="ms-2 text-xs font-bold text-slate-500">
              ({summary.front_axles} أمامي + {summary.rear_axles} خلفي
              {summary.up_axles > 0 && ` · ${summary.up_axles} مرفوع`}
              {summary.wheel_class === 'SMALL' && ' · عجلات صغيرة'})
            </span>
          </div>

          {status === 'exact' && (
            <span className="flex items-center gap-1 text-sm font-bold text-emerald-700">
              <CheckCircle2 size={18} /> مطابقة: {activeRule?.label_ar}
            </span>
          )}
          {status === 'collision' && (
            <span className="flex items-center gap-1 text-sm font-bold text-amber-700">
              <AlertTriangle size={18} /> تعارض: {candidates.length} قواعد بنفس الحمولة
            </span>
          )}
          {status === 'unmapped' && (
            <span className="flex items-center gap-1 text-sm font-bold text-red-700">
              <XCircle size={18} /> غير مطابق لقاعدة في الجدول
            </span>
          )}
        </div>

        {/* exact: note other tons-collision rules */}
        {status === 'exact' && candidates.length > 1 && (
          <p className="mt-2 text-xs font-semibold text-amber-800">
            ملحوظة: توجد {candidates.length - 1} قاعدة أخرى بنفس الحمولة (
            {candidates
              .filter((c) => c.rule.rule_id !== activeRule?.rule_id)
              .map((c) => c.rule.rule_id)
              .join('، ')}
            ) — التكوين الحالي يطابق القاعدة الموضحة أعلاه بالكامل.
          </p>
        )}

        {/* collision candidates with mismatch reasons */}
        {status === 'collision' && (
          <div className="mt-3 grid gap-2">
            {candidates.map(({ rule, mismatches }) => (
              <div
                key={rule.rule_id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-white px-3 py-2"
              >
                <div className="min-w-0">
                  <span className="font-mono text-xs font-bold text-navy">{rule.rule_id}</span>
                  <span className="ms-2 text-xs font-semibold text-slate-600">{rule.label_ar}</span>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {mismatches.map((m) => (
                      <span
                        key={m}
                        className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-bold text-red-700"
                      >
                        {m}
                      </span>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onApplyRule(side, rule)}
                  className="shrink-0 rounded-lg bg-navy px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-navy-mid"
                >
                  تطبيق هذه القاعدة
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
