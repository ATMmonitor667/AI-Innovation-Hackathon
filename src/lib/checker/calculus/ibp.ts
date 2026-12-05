import type { CheckResult } from "../types";

/**
 * Integration-by-parts step checker. Only differentiates, never integrates:
 *   u * dv-integrand == f        -> ibp_u_dv_product
 *   du == u'                     -> ibp_du
 *   v' == dv-integrand           -> ibp_v
 *   (uv)' - v*u' == f            -> ibp_assembly / ibp_sign
 *   F' == f                      -> ibp_final_antiderivative
 *   "+ C" present (indefinite)   -> ibp_missing_constant (rubric item)
 */
export interface IbpContext {
  integrandLatex: string;
  variable: string;
  u?: string;
  dv?: string;
  du?: string;
  v?: string;
  definite?: { lower: string; upper: string };
}

export type IbpLineKind = "assignment" | "continuation" | "final" | "scratch";

export function classifyLine(_latex: string): IbpLineKind {
  // TODO(B): "u = x", "dv = e^{2x}dx" -> assignment; "= ..." -> continuation.
  return "continuation";
}

export function checkIbpLine(_ctx: IbpContext, _lineLatex: string): CheckResult {
  // TODO(B): implement with numeric.ts; return a reason code for each failure.
  return { status: "unsupported", reasonCode: "unsupported_form" };
}
