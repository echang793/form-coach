/** Order must match the `joints` list in PoseAnalyzerModule.swift. */
export const JOINTS = ['nose', 'neck', 'lSho', 'rSho', 'lElb', 'rElb', 'lWri', 'rWri', 'root', 'lHip', 'rHip', 'lKne', 'rKne', 'lAnk', 'rAnk'] as const;
export type Joint = (typeof JOINTS)[number];
/** x runs right and y runs up. Both are in units of picture height. */
export type Pt = { x: number; y: number; c: number };
export type Pose = Record<Joint, Pt | null>;
export type Frame = { t: number; p: Pose };
export type RawClip = { aspect: number; duration: number; frames: number[][] };

export type View = 'side' | 'angled' | 'front';
export type FormId = 'plank' | 'pullup' | 'kneeRaise' | 'curl' | 'complex' | 'pushup' | 'squat' | 'lunge' | 'bridge' | 'rdl' | 'db-press' | 'lateral-raise' | 'side-plank' | 'hip-thrust' | 'db-row' | 'wall-sit';
export type Status = 'good' | 'near' | 'fix';

export type CheckResult = {
  id: string; label: string; status: Status; value: number; display: string;
  badReps: number[]; clip: number; t: number;
  /** For holds: seconds into the hold when the problem began. */
  from?: number;
};
export type Unseen = { id: string; label: string; views: View[] };
export type Still = { clip: number; t: number; aspect: number; pose: Partial<Record<Joint, [number, number]>>; caption: string; file?: string };
export type ClipResult = {
  /** Seconds held, for planks. `reps` is 0 for a hold and counts rounds for the combo. */
  hold?: number;
  /** Planks only: hip position each second. 0 is in line, minus is sagging. */
  trace?: number[];
  view: View; reps: number; avgRepSeconds: number;
  checks: CheckResult[]; unseen: Unseen[]; stills: Still[];
};
export type ClipOutcome = ({ ok: true } & ClipResult) | { ok: false; title: string; fix: string };
export type Analysis = {
  id: string; date: string; form: FormId; engine: number; views: View[];
  reps: number; avgRepSeconds: number; checks: CheckResult[]; unseen: Unseen[]; stills: Still[];
  hold?: number; trace?: number[]; hurt?: boolean; sample?: boolean;
  /** What she said this check got wrong. The plan then ignores it. */
  wrong?: string[];
};
