import { useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw, Search, XCircle } from 'lucide-react';
import { GAP_AR } from '../lib/engine';
import type { RuleBook, Side } from '../types';

/* ---------------- Rules table drawer ---------------- */

export function RulesTable({ book }: { book: RuleBook }) {
  const [filter, setFilter] = useState<'ALL' | Side>('ALL');
  const [query, setQuery] = useState('');

  const rows = useMemo(() => {
    return book.rules.filter((r) => {
      if (filter !== 'ALL' && r.side !== filter) return false;
      const q = query.trim();
      if (!q) return true;
      return (
        r.rule_id.toLowerCase().includes(q.toLowerCase()) ||
        r.label_ar.includes(q) ||
        String(r.tons) === q
      );
    });
  }, [book, filter, query]);

  const cols: { key: string; label: string }[] = [
    { key: 'rule_id', label: 'rule_id' },
    { key: 'side', label: 'side' },
    { key: 'tons', label: 'tons' },
    { key: 'total_axles', label: 'total_axles' },
    { key: 'front_axles', label: 'front_axles' },
    { key: 'rear_axles', label: 'rear_axles' },
    { key: 'up_axles', label: 'up_axles' },
    { key: 'wheel_class', label: 'wheel_class' },
    { key: 'spacing_band', label: 'spacing_band' },
    { key: 'isolated_allowed', label: 'isolated_allowed' },
    { key: 'weights_ar', label: 'weights_ar' },
    { key: 'label_ar', label: 'label_ar' },
  ];

  const cell = (r: RuleBook['rules'][number], key: string): string => {
    if (key === 'isolated_allowed') return r.isolated_allowed ? '✓' : '—';
    if (key === 'spacing_band') return GAP_AR[r.spacing_band];
    return String(r[key as keyof typeof r]);
  };

  return (
    <div className="rounded-2xl border border-slate-300 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-extrabold text-navy">جدول القواعد المعتمد (axle_rules_table.csv)</h3>
        <span className="rounded-full bg-navy px-3 py-1 text-xs font-bold text-white">
          {rows.length} / {book.rules.length} قاعدة
        </span>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        {(
          [
            ['ALL', 'الكل'],
            ['HEAD', 'رأس الشاحنة'],
            ['TAIL', 'المقطورة'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
              filter === value
                ? 'border-navy bg-navy text-white'
                : 'border-slate-300 bg-white text-navy hover:bg-slate-50'
            }`}
          >
            {label}
          </button>
        ))}
        <label className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5">
          <Search size={14} className="text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="بحث برقم القاعدة أو الحمولة..."
            className="w-48 bg-transparent text-xs font-semibold text-navy outline-none placeholder:text-slate-400"
          />
        </label>
      </div>

      <div className="nice-scroll max-h-[340px] overflow-auto rounded-xl border border-slate-200">
        <table className="w-full border-collapse text-xs">
          <thead className="sticky top-0 z-10">
            <tr>
              {cols.map((c) => (
                <th
                  key={c.key}
                  className="border border-slate-200 bg-slate-100 px-2 py-2 text-right font-bold text-navy"
                >
                  {c.label}
                </th>
              ))}
              <th className="border border-slate-200 bg-slate-100 px-2 py-2 text-right font-bold text-navy">
                تعارض
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.rule_id} className={r.requires_disambiguation ? 'bg-amber-50' : ''}>
                {cols.map((c) => (
                  <td
                    key={c.key}
                    className={`border border-slate-200 px-2 py-1.5 text-navy ${
                      c.key === 'rule_id' || c.key === 'weights_ar'
                        ? 'font-mono font-bold'
                        : c.key === 'label_ar'
                          ? 'min-w-[220px] font-semibold'
                          : ''
                    }`}
                  >
                    {cell(r, c.key)}
                  </td>
                ))}
                <td className="border border-slate-200 px-2 py-1.5">
                  {r.requires_disambiguation ? (
                    <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white">
                      {r.collision_rule_ids.length + 1} خيارات
                    </span>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={cols.length + 1} className="px-2 py-6 text-center font-bold text-slate-400">
                  لا توجد قواعد مطابقة للبحث
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- JSON editor drawer ---------------- */

interface JsonEditorProps {
  book: RuleBook;
  onApply: (book: RuleBook) => void;
  onReset: () => void;
}

export function JsonEditor({ book, onApply, onReset }: JsonEditorProps) {
  const [text, setText] = useState(() => JSON.stringify(book, null, 2));
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  const apply = () => {
    try {
      const parsed = JSON.parse(text) as RuleBook;
      if (!Array.isArray(parsed.rules)) throw new Error('rules يجب أن تكون مصفوفة');
      const bad = parsed.rules.find((r) => !r.rule_id || !r.side || typeof r.tons !== 'number');
      if (bad) throw new Error('قاعدة ناقصة الحقول (rule_id / side / tons)');
      parsed.rule_count = parsed.rules.length;
      onApply(parsed);
      setError(null);
      setOkMsg(`تم تطبيق JSON المحدث (${parsed.rules.length} قاعدة)`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطأ غير معروف');
      setOkMsg(null);
    }
  };

  const reset = () => {
    onReset();
  };

  return (
    <div className="rounded-2xl border border-slate-300 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-extrabold text-navy">JSON المترجم من الجدول (قابل للتعديل والتطبيق)</h3>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={reset}
            className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-navy transition-colors hover:bg-slate-50"
          >
            <RotateCcw size={14} /> استعادة الأصلية
          </button>
          <button
            type="button"
            onClick={apply}
            className="rounded-lg bg-gold px-3 py-1.5 text-xs font-extrabold text-navy transition-colors hover:brightness-105"
          >
            تطبيق JSON
          </button>
        </div>
      </div>

      {error && (
        <p className="mb-2 flex items-center gap-1 rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
          <XCircle size={15} /> خطأ في JSON: {error}
        </p>
      )}
      {okMsg && (
        <p className="mb-2 flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">
          <CheckCircle2 size={15} /> {okMsg}
        </p>
      )}

      <textarea
        dir="ltr"
        value={text}
        onChange={(e) => setText(e.target.value)}
        spellCheck={false}
        className="nice-scroll h-[240px] w-full rounded-xl border border-slate-300 bg-[#0b192c] p-3 text-left font-mono text-xs leading-relaxed text-blue-200 outline-none focus:border-gold"
      />
    </div>
  );
}
