import { createContext, useContext } from "react";
import type { Criterion, Evaluation } from "@/lib/evaluation";

type EvaluationState = {
  evaluations: Evaluation[];
  addEvaluation: (evaluation: Evaluation) => void;
  saveSelfEvaluation: (id: string, criteria: Criterion[]) => void;
  saveCriteriaDetails: (id: string, criteria: Criterion[]) => void;
};

// Keep context identity outside the component's Fast Refresh boundary.
export const EvaluationContext = createContext<EvaluationState | null>(null);

export function useEvaluations() {
  const context = useContext(EvaluationContext);
  if (!context) throw new Error("EvaluationProvider is required");
  return context;
}