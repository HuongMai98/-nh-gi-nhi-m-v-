import { useState, type ReactNode } from "react";
import { EVALUATIONS, canSelfEvaluate, mockPerformerFor, type Criterion, type Evaluation } from "@/lib/evaluation";
import { EvaluationContext } from "@/components/evaluation-context";

export function EvaluationProvider({ children }: { children: ReactNode }) {
  const [evaluations, setEvaluations] = useState(EVALUATIONS);
  const now = () => new Date().toLocaleString("vi-VN");
  const saveSelfEvaluation = (id: string, criteria: Criterion[]) => setEvaluations((current) => current.map((evaluation) => evaluation.id === id && canSelfEvaluate(evaluation, mockPerformerFor(evaluation)) ? { ...evaluation, criteria: evaluation.criteria.map((criterion, i) => ({ ...criterion, self: criteria[i]?.self ?? criterion.self })), updated: now() } : evaluation));
   /** Saves evaluation descriptions; task-owned dates and gated scores remain unchanged. */
   const saveCriteriaDetails = (id: string, criteria: Criterion[]) => setEvaluations((current) => current.map((evaluation) => evaluation.id !== id ? evaluation : { ...evaluation, updated: now(), criteria: evaluation.criteria.map((criterion, i) => { const c = criteria[i]; return c ? { ...criterion, kpi: c.kpi, method: c.method, unit: c.unit, result: c.result } : criterion; }) }));
  return <EvaluationContext.Provider value={{ evaluations, addEvaluation: (evaluation) => setEvaluations((current) => [evaluation, ...current]), saveSelfEvaluation, saveCriteriaDetails }}>{children}</EvaluationContext.Provider>;
}

