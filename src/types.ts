export type Side = 'HEAD' | 'TAIL';
export type AxleRole = 'front' | 'rear';
export type GapBand = 'NONE' | 'CLOSE' | 'SMALL' | 'MEDIUM' | 'LARGE';
export type WheelClass = 'STD' | 'SMALL';

export interface Axle {
  id: string;
  role: AxleRole;
  load: number;
  /** Raised (lifted off the ground) */
  up: boolean;
  small: boolean;
  /** Gap band between this axle and the next one. Last axle: NONE. */
  gap: GapBand;
}

export interface SideConfig {
  axles: Axle[];
  isolated: boolean;
}

export interface AxleRule {
  rule_id: string;
  side: Side;
  tons: number;
  total_axles: number;
  front_axles: number;
  rear_axles: number;
  up_axles: number;
  wheel_class: WheelClass;
  spacing_band: GapBand;
  isolated_allowed: boolean;
  priority: number;
  weights_ar: string;
  label_ar: string;
  collision_rule_ids: string[];
  requires_disambiguation: boolean;
}

export interface RuleBook {
  source: string;
  version: string;
  rule_count: number;
  rules: AxleRule[];
}

/** Computed dimensions of a side configuration, comparable 1:1 with a rule. */
export interface SideSummary {
  total: number;
  total_axles: number;
  front_axles: number;
  rear_axles: number;
  up_axles: number;
  wheel_class: WheelClass;
  spacing_band: GapBand;
  isolated: boolean;
}

export type MatchStatus = 'exact' | 'collision' | 'unmapped';

export interface RuleCandidate {
  rule: AxleRule;
  /** Human-readable Arabic reasons this rule does NOT exactly match the current geometry. Empty = exact. */
  mismatches: string[];
}

export interface SideMatch {
  summary: SideSummary;
  status: MatchStatus;
  /** The exactly-matched rule, if any. */
  activeRule: AxleRule | null;
  /** All rules with the same tons (collision candidates), exact one first. */
  candidates: RuleCandidate[];
}

/** Legacy Go-Smart gate payload — field names preserved from v5. */
export interface GatePayload {
  truckMaxLoadRadioButtons: number;
  truckAxleRuleId: string | null;
  rearMaxLoadRadioButtons: number;
  rearAxleRuleId: string | null;
  combinedTons: number;
  headCollisions: string[];
  tailCollisions: string[];
}
