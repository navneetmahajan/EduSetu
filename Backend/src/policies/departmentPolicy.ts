import type { EvaluationContext } from "../permissions/engine.js";

/**
 * Department Scoping Policy — ABAC Check B (Stub)
 *
 * When activated, this will restrict access based on the user's department
 * attribute vs. the resource's department. For now, it's a pass-through
 * that allows everything.
 *
 * To activate:
 *   1. Add a `department` field to UserSchoolMembership
 *   2. Add a `department` field to resources that need scoping
 *   3. Implement the actual scoping logic below
 *   4. No engine changes needed — the engine already calls this function
 */

export interface DepartmentCheckResult {
    allowed: boolean;
    detail?: string | undefined;
}

/**
 * Stub — always allows. Replace with real scoping logic when
 * department-level isolation is needed.
 */
export function checkDepartmentScope(_ctx: EvaluationContext): DepartmentCheckResult {
    return { allowed: true };
}
