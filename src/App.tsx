import { useMemo, useState } from 'react';
import { Braces, CheckCircle2, Copy, Save, Table2 } from 'lucide-react';
import AxleSideCard from './components/AxleSideCard';
import { JsonEditor, RulesTable } from './components/Drawers';
import type { AxleStripHandlers } from './components/AxleStrip';
import {
  configFromRule,
  isFixedGroupGap,
  makeAxle,
  matchSide,
  nextGap,
  nextLoad,
} from './lib/engine';
import type {
  AxleRole,
  AxleRule,
  GatePayload,
  RuleBook,
  Side,
  SideConfig,
} from './types';
import originalBook from './data/axleRules.json';

const ORIGINAL_BOOK = originalBook as RuleBook;

type ScenarioName = 'std' | 'head33_collision' | 'tail33_collision' | 'tail32_small' | 'head40_iso';

const SCENARIOS: { name: ScenarioName; label: string }[] = [
  { name: 'std', label: 'قياسي (27T + 36T)' },
  { name: 'head33_collision', label: 'تعارض رأس 33T (خياران)' },
  { name: 'tail33_collision', label: 'تعارض مقطورة 33T (3 خيارات)' },
  { name: 'tail32_small', label: 'مقطورة 32T عجلات صغيرة (4×8T)' },
  { name: 'head40_iso', label: 'رأس 40T محور معزول' },
];

interface BuilderProps {
  /** Called with the legacy gate payload when the operator saves a fully matched configuration. */
  onSave?: (payload: GatePayload) => void;
}

function ruleById(book: RuleBook, id: string): AxleRule | undefined {
  return book.rules.find((r) => r.rule_id === id);
}

export default function App({ onSave }: BuilderProps) {
  const [book, setBook] = useState<RuleBook>(ORIGINAL_BOOK);
  const [jsonResetKey, setJsonResetKey] = useState(0);
  const [showTable, setShowTable] = useState(false);
  const [showJson, setShowJson] = useState(false);
  const [saveMsg, setSaveMsg] = useState('جاهز');
  const [saveOk, setSaveOk] = useState<boolean | null>(null);
  const [copied, setCopied] = useState(false);

  const [configs, setConfigs] = useState<Record<Side, SideConfig>>(() => ({
    HEAD: configFromRule(ruleById(ORIGINAL_BOOK, 'H_27_3X')!),
    TAIL: configFromRule(ruleById(ORIGINAL_BOOK, 'T_36_4X_SMALL')!),
  }));

  const matches = useMemo(
    () => ({
      HEAD: matchSide('HEAD', configs.HEAD, book),
      TAIL: matchSide('TAIL', configs.TAIL, book),
    }),
    [configs, book],
  );

  const payload: GatePayload = useMemo(
    () => ({
      truckMaxLoadRadioButtons: matches.HEAD.summary.total,
      truckAxleRuleId: matches.HEAD.activeRule?.rule_id ?? null,
      rearMaxLoadRadioButtons: matches.TAIL.summary.total,
      rearAxleRuleId: matches.TAIL.activeRule?.rule_id ?? null,
      combinedTons: matches.HEAD.summary.total + matches.TAIL.summary.total,
      headCollisions: matches.HEAD.candidates.map((c) => c.rule.rule_id),
      tailCollisions: matches.TAIL.candidates.map((c) => c.rule.rule_id),
    }),
    [matches],
  );

  const updateSide = (side: Side, updater: (c: SideConfig) => SideConfig) => {
    setConfigs((prev) => ({ ...prev, [side]: updater(prev[side]) }));
    setSaveMsg('جاهز');
    setSaveOk(null);
  };

  /* ---------- side operations ---------- */

  const applyRule = (side: Side, rule: AxleRule) => {
    updateSide(side, () => configFromRule(rule));
  };

  const addAxle = (side: Side, role: AxleRole) => {
    updateSide(side, (c) => {
      const axles = c.axles.map((a, i) =>
        i === c.axles.length - 1 && a.gap === 'NONE' ? { ...a, gap: 'CLOSE' as const } : a,
      );
      axles.push(makeAxle(role, role === 'front' ? 7 : 10, false, false, 'NONE'));
      return { ...c, axles };
    });
  };

  const removeLastAxle = (side: Side) => {
    updateSide(side, (c) => {
      if (c.axles.length <= 1) return c;
      const axles = c.axles.slice(0, -1).map((a, i, arr) =>
        i === arr.length - 1 ? { ...a, gap: 'NONE' as const } : a,
      );
      return { ...c, axles };
    });
  };

  const axleHandlers = (side: Side): AxleStripHandlers => ({
    onToggleUp: (index) =>
      updateSide(side, (c) => ({
        ...c,
        axles: c.axles.map((a, i) => {
          if (i !== index) return a;
          const up = !a.up;
          return { ...a, up, load: up ? (a.role === 'front' ? 4 : 6) : a.role === 'front' ? 7 : 10 };
        }),
      })),
    onCycleLoad: (index) =>
      updateSide(side, (c) => ({
        ...c,
        axles: c.axles.map((a, i) => (i === index ? { ...a, load: nextLoad(a.load) } : a)),
      })),
    onToggleSmall: (index) =>
      updateSide(side, (c) => ({
        ...c,
        axles: c.axles.map((a, i) => (i === index ? { ...a, small: !a.small } : a)),
      })),
    onRemoveAxle: (index) =>
      updateSide(side, (c) => {
        if (c.axles.length <= 1) return c;
        const axles = c.axles
          .filter((_, i) => i !== index)
          .map((a, i, arr) => (i === arr.length - 1 ? { ...a, gap: 'NONE' as const } : a));
        return { ...c, axles };
      }),
    onCycleGap: (index) =>
      updateSide(side, (c) => {
        if (isFixedGroupGap(side, c.axles, index)) return c; // HEAD front↔rear distance is fixed
        return {
          ...c,
          axles: c.axles.map((a, i) => (i === index ? { ...a, gap: nextGap(a.gap) } : a)),
        };
      }),
  });

  const selectByTons = (side: Side, tons: number) => {
    const rule = book.rules
      .filter((r) => r.side === side && r.tons === tons)
      .sort((a, b) => a.priority - b.priority)[0];
    if (rule) applyRule(side, rule);
  };

  /* ---------- scenarios ---------- */

  const loadScenario = (name: ScenarioName) => {
    const stdHead = () => configFromRule(ruleById(book, 'H_27_3X')!);
    const stdTail = () => configFromRule(ruleById(book, 'T_36_4X_SMALL')!);

    switch (name) {
      case 'std':
        setConfigs({ HEAD: stdHead(), TAIL: stdTail() });
        break;
      case 'head33_collision':
        setConfigs({
          HEAD: {
            isolated: false,
            axles: [
              makeAxle('front', 7, false, false, 'CLOSE'),
              makeAxle('rear', 10, false, false, 'CLOSE'),
              makeAxle('rear', 10, false, false, 'CLOSE'),
              makeAxle('rear', 6, true, false, 'NONE'),
            ],
          },
          TAIL: stdTail(),
        });
        break;
      case 'tail33_collision':
        setConfigs({
          HEAD: stdHead(),
          TAIL: {
            isolated: true,
            axles: [
              makeAxle('rear', 11, false, false, 'LARGE'),
              makeAxle('rear', 11, false, false, 'LARGE'),
              makeAxle('rear', 11, false, false, 'NONE'),
            ],
          },
        });
        break;
      case 'tail32_small':
        setConfigs({ HEAD: stdHead(), TAIL: configFromRule(ruleById(book, 'T_32_8X_SMALL')!) });
        break;
      case 'head40_iso':
        setConfigs({ HEAD: configFromRule(ruleById(book, 'H_40_4X_ISO')!), TAIL: stdTail() });
        break;
    }
    setSaveMsg('جاهز');
    setSaveOk(null);
  };

  /* ---------- save ---------- */

  const saveGate = () => {
    if (payload.truckAxleRuleId && payload.rearAxleRuleId) {
      onSave?.(payload);
      setSaveOk(true);
      setSaveMsg(
        `تم الحفظ: HEAD=${payload.truckAxleRuleId} (${payload.truckMaxLoadRadioButtons}T)، TAIL=${payload.rearAxleRuleId} (${payload.rearMaxLoadRadioButtons}T)`,
      );
    } else {
      setSaveOk(false);
      const problems: string[] = [];
      if (!payload.truckAxleRuleId)
        problems.push(
          matches.HEAD.status === 'collision' ? 'الرأس: تعارض يحتاج حسمًا' : 'الرأس: غير مطابق',
        );
      if (!payload.rearAxleRuleId)
        problems.push(
          matches.TAIL.status === 'collision' ? 'المقطورة: تعارض يحتاج حسمًا' : 'المقطورة: غير مطابقة',
        );
      setSaveMsg(`لا يمكن الحفظ — ${problems.join(' · ')}`);
    }
  };

  const copyPayload = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const handleApplyJson = (next: RuleBook) => {
    setBook(next);
    setSaveMsg(`تم تطبيق JSON المحدث (${next.rules.length} قاعدة)`);
    setSaveOk(null);
  };

  const handleResetJson = () => {
    setBook(ORIGINAL_BOOK);
    setJsonResetKey((k) => k + 1);
    setSaveMsg('تمت استعادة القواعد الأصلية');
    setSaveOk(null);
  };

  const canSave = Boolean(payload.truckAxleRuleId && payload.rearAxleRuleId);

  return (
    <div className="min-h-screen">
      {/* header */}
      <header className="sticky top-0 z-40 border-b-4 border-gold bg-gradient-to-l from-navy to-navy-mid text-white shadow-lg">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <h1 className="text-lg font-black sm:text-xl">
              محاكي بوابة الشاحنات — منشئ المحاور الديناميكي{' '}
              <span className="font-mono text-sm font-semibold text-blue-200">(Table v{book.version})</span>
            </h1>
            <small className="text-blue-100">
              مصدر الحقيقة: جدول القواعد المترجم إلى JSON مع كشف التعارضات والربط بالحقول القديمة
            </small>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowTable((v) => !v)}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                showTable
                  ? 'border-white bg-white text-navy'
                  : 'border-blue-300/50 bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Table2 size={15} /> عرض جدول القواعد
            </button>
            <button
              type="button"
              onClick={() => setShowJson((v) => !v)}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                showJson
                  ? 'border-white bg-white text-navy'
                  : 'border-blue-300/50 bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Braces size={15} /> تحرير / استيراد JSON
            </button>
            <button
              type="button"
              onClick={saveGate}
              className="flex items-center gap-1.5 rounded-lg bg-gold px-4 py-2 text-xs font-black text-navy shadow transition-all hover:brightness-105"
            >
              <Save size={15} /> حفظ (saveGate)
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] px-3 pb-36 pt-4 sm:px-4">
        {/* scenarios */}
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="text-sm font-extrabold text-navy">سيناريوهات سريعة:</span>
          {SCENARIOS.map((s) => (
            <button
              key={s.name}
              type="button"
              onClick={() => loadScenario(s.name)}
              className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-navy shadow-sm transition-colors hover:border-gold hover:bg-gold-bg"
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* HEAD / TAIL builders */}
        <div className="grid gap-4 xl:grid-cols-2">
          <AxleSideCard
            side="HEAD"
            config={configs.HEAD}
            match={matches.HEAD}
            book={book}
            stripHandlers={axleHandlers('HEAD')}
            onApplyRule={applyRule}
            onAddAxle={addAxle}
            onRemoveLastAxle={removeLastAxle}
            onToggleIsolated={(side, value) => updateSide(side, (c) => ({ ...c, isolated: value }))}
            onSelectByTons={selectByTons}
          />
          <AxleSideCard
            side="TAIL"
            config={configs.TAIL}
            match={matches.TAIL}
            book={book}
            stripHandlers={axleHandlers('TAIL')}
            onApplyRule={applyRule}
            onAddAxle={addAxle}
            onRemoveLastAxle={removeLastAxle}
            onToggleIsolated={(side, value) => updateSide(side, (c) => ({ ...c, isolated: value }))}
            onSelectByTons={selectByTons}
          />
        </div>

        {/* drawers */}
        {showTable && (
          <div className="mt-4">
            <RulesTable book={book} />
          </div>
        )}
        {showJson && (
          <div className="mt-4">
            <JsonEditor key={jsonResetKey} book={book} onApply={handleApplyJson} onReset={handleResetJson} />
          </div>
        )}

        {/* payload preview */}
        <details className="group mt-4 rounded-2xl border border-slate-700 bg-[#0b192c] shadow-sm">
          <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-bold text-blue-200 [&::-webkit-details-marker]:hidden">
            <span>Gate payload (JSON) — الحقول القديمة المتوافقة</span>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                copyPayload();
              }}
              className="flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-white/20"
            >
              {copied ? <CheckCircle2 size={14} /> : <Copy size={14} />}
              {copied ? 'تم النسخ' : 'نسخ JSON'}
            </button>
          </summary>
          <pre
            dir="ltr"
            className="nice-scroll max-h-[260px] overflow-auto px-4 pb-4 text-left font-mono text-xs leading-relaxed text-blue-300"
          >
            {JSON.stringify(payload, null, 2)}
          </pre>
        </details>
      </main>

      {/* sticky summary / save bar */}
      <footer className="fixed inset-x-0 bottom-0 z-40 border-t-4 border-gold bg-navy text-white shadow-[0_-6px_24px_rgba(15,39,68,0.35)]">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex flex-wrap items-center gap-5">
            <div>
              <div className="text-[11px] font-bold text-slate-300">الإجمالي</div>
              <div className="text-xl font-black leading-tight text-gold">{payload.combinedTons} طن</div>
            </div>
            <div>
              <div className="text-[11px] font-bold text-slate-300">قاعدة الرأس</div>
              <div
                className={`font-mono text-sm font-bold ${payload.truckAxleRuleId ? 'text-emerald-300' : 'text-red-300'}`}
              >
                {payload.truckAxleRuleId ?? (matches.HEAD.status === 'collision' ? 'تعارض!' : 'NONE')}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold text-slate-300">قاعدة المقطورة</div>
              <div
                className={`font-mono text-sm font-bold ${payload.rearAxleRuleId ? 'text-emerald-300' : 'text-red-300'}`}
              >
                {payload.rearAxleRuleId ?? (matches.TAIL.status === 'collision' ? 'تعارض!' : 'NONE')}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`flex items-center gap-1 text-xs font-bold sm:text-sm ${
                saveOk === true ? 'text-emerald-300' : saveOk === false ? 'text-red-300' : 'text-amber-200'
              }`}
            >
              {saveOk === true && <CheckCircle2 size={16} />}
              {saveMsg}
            </span>
            <button
              type="button"
              onClick={saveGate}
              className={`flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-black shadow transition-all ${
                canSave
                  ? 'bg-gold text-navy hover:brightness-105'
                  : 'cursor-not-allowed bg-slate-600 text-slate-300 opacity-70'
              }`}
            >
              <Save size={16} /> حفظ
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
