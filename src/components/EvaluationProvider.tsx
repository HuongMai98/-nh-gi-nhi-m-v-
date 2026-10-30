import { createContext, useContext, useState, type ReactNode } from "react";
import { EVALUATIONS, type Evaluation } from "@/lib/evaluation";

const EvaluationContext = createContext<{ evaluations: Evaluation[]; addEvaluation: (evaluation: Evaluation) => void } | null>(null);

export function EvaluationProvider({ children }: { children: ReactNode }) {
  const [evaluations, setEvaluations] = useState(EVALUATIONS);
  return <EvaluationContext.Provider value={{ evaluations, addEvaluation: (evaluation) => setEvaluations((current) => [evaluation, ...current]) }}>{children}</EvaluationContext.Provider>;
}

export function useEvaluations() {
  const context = useContext(EvaluationContext);
  if (!context) throw new Error("EvaluationProvider is required");
  return context;
}