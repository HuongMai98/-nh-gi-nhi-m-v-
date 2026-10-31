import { createContext, useContext, useState, type ReactNode } from "react";
import { EVALUATIONS, canSelfEvaluate, MOCK_CURRENT_PERFORMER, type Criterion, type Evaluation } from "@/lib/evaluation";

const EvaluationContext = createContext<{ evaluations: Evaluation[]; addEvaluation: (evaluation: Evaluation) => void; saveSelfEvaluation: (id: string, criteria: Criterion[]) => void } | null>(null);

export function EvaluationProvider({ children }: { children: ReactNode }) {
  const [evaluations, setEvaluations] = useState(EVALUATIONS);
  return <EvaluationContext.Provider value={{ evaluations, addEvaluation: (evaluation) => setEvaluations((current) => [evaluation, ...current]), saveSelfEvaluation: (id, criteria) => setEvaluations((current) => current.map((evaluation) => evaluation.id === id && canSelfEvaluate(evaluation, MOCK_CURRENT_PERFORMER) ? { ...evaluation, criteria: evaluation.criteria.map((criterion, i) => ({ ...criterion, self: criteria[i]?.self ?? criterion.self })), updated: new Date().toLocaleString("vi-VN") } : evaluation)) }}>{children}</EvaluationContext.Provider>;
}

export function useEvaluations() {
  const context = useContext(EvaluationContext);
  if (!context) throw new Error("EvaluationProvider is required");
  return context;
}