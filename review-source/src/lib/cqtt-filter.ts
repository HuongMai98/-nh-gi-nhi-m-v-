import type { Evaluation } from "./evaluation";
export type CqttStatus = "pending" | "report" | "waiting" | "submitted";
export function cqttStatus(e: Evaluation): CqttStatus | null {
  if (e.step === "cqtt") return "pending";
  if (e.step === "cqtt_report") return "report";
  if (e.step === "response") return "waiting";
  // CQTT hiện dùng bước `council` để chấm điểm/tính Ki; giữ bộ lọc CQTT
  // tương thích với dữ liệu cũ (`cqtt`) và dữ liệu mới (`council`).
  if (["council", "council_adjust"].includes(e.step)) return e.councilReviewed ? "report" : "pending";
  if (["ceo", "approved", "dispatch", "sign", "done"].includes(e.step)) return "submitted";
  return null;
}
