import type {
  Axle,
  AxleRole,
  AxleRule,
  GapBand,
  RuleBook,
  RuleCandidate,
  Side,
  SideConfig,
  SideMatch,
  SideSummary,
} from '../types';

export const GAPS: GapBand[] = ['NONE', 'CLOSE', 'SMALL', 'MEDIUM', 'LARGE'];

export const GAP_AR: Record<GapBand, string> = {
  NONE: 'بدون فاصل',
  CLOSE: 'متقارب',
  SMALL: 'صغير',
  MEDIUM: 'متوسط',
  LARGE: 'كبير',
};

/** Visual connector width (px) per gap band — spacing becomes visible, not just a label. */
export const GAP_WIDTH: Record<GapBand, number> = {
  NONE: 14,
  CLOSE: 30,
  SMALL: 44,
  MEDIUM: 62,
  LARGE: 92,
};

export const LOAD_SEQUENCE = [4, 6, 7, 8, 9, 10, 11, 13];

export const SIDE_AR: Record<Side, string> = {
  HEAD: 'رأس الشاحنة',
  TAIL: 'المقطورة',
};

let axleSeq = 0;
export function makeAxle(
  role: AxleRole,
  load: number,
  up = false,
  small = false,
  gap: GapBand = 'CLOSE',
): Axle {
  axleSeq += 1;
  return { id: `axle-${axleSeq}`, role, load, up, small, gap };
}

/**
 * In the HEAD, the gap between the front (steer) group and the rear group is a fixed
 * physical separation — there is no adjustable spacing option between front and rear
 * axles (whether there is 1 or 2 front axles). Only gaps *within* a group count.
 */
export function isFixedGroupGap(side: Side, axles: Axle[], index: number): boolean {
  const next = axles[index + 1];
  return side === 'HEAD' && !!next && next.role !== axles[index].role;
}

export function summarize(config: SideConfig, side: Side): SideSummary {
  const { axles } = config;
  const gapsBetween = axles
    .slice(0, -1)
    .filter((_, i) => !isFixedGroupGap(side, axles, i))
    .map((a) => a.gap);
  let spacing_band: GapBand = 'NONE';
  if (gapsBetween.includes('LARGE')) spacing_band = 'LARGE';
  else if (gapsBetween.includes('MEDIUM')) spacing_band = 'MEDIUM';
  else if (gapsBetween.includes('SMALL')) spacing_band = 'SMALL';
  else if (gapsBetween.length > 0) spacing_band = 'CLOSE';

  return {
    total: axles.reduce((acc, a) => acc + Number(a.load || 0), 0),
    total_axles: axles.length,
    front_axles: axles.filter((a) => a.role === 'front').length,
    rear_axles: axles.filter((a) => a.role === 'rear').length,
    up_axles: axles.filter((a) => a.up).length,
    wheel_class: axles.some((a) => a.small) ? 'SMALL' : 'STD',
    spacing_band,
    isolated: config.isolated,
  };
}

/** "7+10+6" -> [7,10,6]; "4×8" -> [8,8,8,8] */
export function parseWeights(weightsAr: string): number[] {
  return weightsAr
    .split('+')
    .flatMap((part) => {
      const m = part.trim().match(/^(\d+)\s*[×x*]\s*(\d+)$/);
      if (m) return Array(Number(m[1])).fill(Number(m[2]));
      return [Number(part.trim())];
    })
    .filter((n) => !Number.isNaN(n));
}

/**
 * Build a side configuration from a rule.
 * Raised axles in the v5 table always carry the reduced loads 4T (front) / 6T (rear);
 * we verify that against `up_axles` and fall back to marking the tail axles raised.
 */
export function configFromRule(rule: AxleRule): SideConfig {
  const weights = parseWeights(rule.weights_ar);
  const small = rule.wheel_class === 'SMALL';

  let raised = weights.map((w) => w === 4 || w === 6);
  if (raised.filter(Boolean).length !== rule.up_axles) {
    raised = weights.map((_, i) => i >= weights.length - rule.up_axles);
  }

  const axles = weights.map((w, i) =>
    makeAxle(
      i < rule.front_axles ? 'front' : 'rear',
      w,
      raised[i],
      small,
      i === weights.length - 1 ? 'NONE' : rule.spacing_band === 'NONE' ? 'CLOSE' : rule.spacing_band,
    ),
  );

  // HEAD: front group is always spread from the rear group (fixed separator, not a spacing option)
  if (rule.side === 'HEAD') {
    for (let i = 0; i < axles.length - 1; i += 1) {
      if (axles[i + 1].role !== axles[i].role) axles[i].gap = 'LARGE';
    }
  }

  return { axles, isolated: rule.isolated_allowed };
}

/** Arabic mismatch reasons between a rule and the current summary. Empty = exact match. */
export function ruleMismatches(rule: AxleRule, sum: SideSummary): string[] {
  const out: string[] = [];
  if (rule.total_axles !== sum.total_axles)
    out.push(`عدد المحاور: المطلوب ${rule.total_axles} — الحالي ${sum.total_axles}`);
  if (rule.front_axles !== sum.front_axles)
    out.push(`المحاور الأمامية: المطلوب ${rule.front_axles} — الحالي ${sum.front_axles}`);
  if (rule.rear_axles !== sum.rear_axles)
    out.push(`المحاور الخلفية: المطلوب ${rule.rear_axles} — الحالي ${sum.rear_axles}`);
  if (rule.up_axles !== sum.up_axles)
    out.push(`المحاور المرفوعة: المطلوب ${rule.up_axles} — الحالي ${sum.up_axles}`);
  if (rule.wheel_class !== sum.wheel_class)
    out.push(
      `حجم العجلات: المطلوب ${rule.wheel_class === 'SMALL' ? 'صغير' : 'عادي'} — الحالي ${sum.wheel_class === 'SMALL' ? 'صغير' : 'عادي'}`,
    );
  // spacing_band NONE on a rule = single-axle-group rules where spacing is irrelevant.
  if (rule.spacing_band !== 'NONE' && rule.spacing_band !== sum.spacing_band)
    out.push(`التباعد: المطلوب ${GAP_AR[rule.spacing_band]} — الحالي ${GAP_AR[sum.spacing_band]}`);
  if (!rule.isolated_allowed && sum.isolated) out.push('يوجد محور معزول — القاعدة لا تسمح');
  return out;
}

/**
 * Match a configuration against the rule book (all dimensions, not just counts).
 * - exact: one rule matches the full geometry
 * - collision: tons exist in the table but geometry differs (operator must adjust or apply a candidate)
 * - unmapped: tons not in the table at all
 */
export function matchSide(side: Side, config: SideConfig, book: RuleBook): SideMatch {
  const summary = summarize(config, side);
  const tonsRules = book.rules.filter((r) => r.side === side && r.tons === summary.total);

  const candidates: RuleCandidate[] = tonsRules.map((rule) => ({
    rule,
    mismatches: ruleMismatches(rule, summary),
  }));
  candidates.sort((a, b) => a.mismatches.length - b.mismatches.length);

  const exact = candidates.find((c) => c.mismatches.length === 0) ?? null;

  return {
    summary,
    status: exact ? 'exact' : tonsRules.length > 0 ? 'collision' : 'unmapped',
    activeRule: exact?.rule ?? null,
    candidates,
  };
}

export function nextLoad(load: number): number {
  const i = LOAD_SEQUENCE.indexOf(load);
  return LOAD_SEQUENCE[(i + 1) % LOAD_SEQUENCE.length];
}

export function nextGap(gap: GapBand): GapBand {
  return GAPS[(GAPS.indexOf(gap) + 1) % GAPS.length];
}
