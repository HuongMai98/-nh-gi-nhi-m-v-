import { createContext, useContext, useState, type ReactNode } from "react";
import { EVALUATIONS, canSelfEvaluate, MOCK_CURRENT_PERFORMER, type Criterion, type Evaluation } from "@/lib/evaluation";

type Ctx = { evaluations: Evaluation[]; addEvaluation: (evaluation: Evaluation) => void; saveSelfEvaluation: (id: string, criteria: Criterion[]) => void; saveCriteriaDetails: (id: string, criteria: Criterion[]) => void };
const EvaluationContext = createContext<Ctx | null>(null);

export function EvaluationProvider({ children }: { children: ReactNode }) {
  const [evaluations, setEvaluations] = useState(EVALUATIONS);
  const now = () => new Date().toLocaleString("vi-VN");
  const saveSelfEvaluation = (id: string, criteria: Criterion[]) => setEvaluations((current) => current.map((evaluation) => evaluation.id === id && canSelfEvaluate(evaluation, MOCK_CURRENT_PERFORMER) ? { ...evaluation, criteria: evaluation.criteria.map((criterion, i) => ({ ...criterion, self: criteria[i]?.self ?? criterion.self })), updated: now() } : evaluation));
  /** Saves the editable descriptive fields (KPI, method, unit, dates, result); scores keep their own gating. */
  const saveCriteriaDetails = (id: string, criteria: Criterion[]) => setEvaluations((current) => current.map((evaluation) => evaluation.id !== id ? evaluation : { ...evaluation, updated: now(), criteria: evaluation.criteria.map((criterion, i) => { const c = criteria[i]; return c ? { ...criterion, kpi: c.kpi, method: c.method, unit: c.unit, startDate: c.startDate, endDate: c.endDate, result: c.result } : criterion; }) }));
  return <EvaluationContext.Provider value={{ evaluations, addEvaluation: (evaluation) => setEvaluations((current) => [evaluation, ...current]), saveSelfEvaluation, saveCriteriaDetails }}>{children}</EvaluationContext.Provider>;
}

export function useEvaluations() {
  const context = useContext(EvaluationContext);
  if (!context) throw new Error("EvaluationProvider is required");
  return context;
}
