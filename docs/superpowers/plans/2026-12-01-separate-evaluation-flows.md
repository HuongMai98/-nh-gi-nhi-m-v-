# Separate Evaluation Flows Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tách hoàn toàn luồng Khối Đơn vị và Khối Cơ quan trong dữ liệu, trạng thái, màn hình và quyền thao tác, đồng thời nối đúng bước trình ký công văn của Khối Đơn vị sang CQTT Khối Cơ quan.

**Architecture:** Dùng một bộ định tuyến luồng duy nhất theo `Evaluation.block`, nhưng mỗi khối có stage/order và handler riêng. Khối Đơn vị đi `CQĐV → Ban Chiến lược → Trình ký công văn → CQTT Khối Cơ quan → Trình ký GĐ`; CQTT chỉ tiếp nhận kết quả đơn vị, không chấm lại. Khối Cơ quan đi `CQ → Tổ giúp việc → CQTT → TGĐ`. Loại bỏ việc dùng tên bước cũ `cqtt` để đại diện cho luồng CQTT mới; luồng CQTT mới dùng `council` nhất quán, còn dữ liệu cũ được chuyển đổi tại một adapter tương thích.

**Tech Stack:** React, TypeScript, TanStack Router, Vitest, Vite.

**Spec:** Yêu cầu người dùng trong cuộc trò chuyện: “Khối Đơn vị: CQĐV → Ban Chiến lược → Trình ký công văn chuyển CQTT Khối Cơ quan → Trình ký GĐ” và “Khối Cơ quan: CQ → Tổ giúp việc → CQTT → TGĐ”.

## Global Constraints

- Phiếu Khối Đơn vị không đi qua Tổ giúp việc; sau BCL phải có bước trình ký công văn và chuyển kết quả sang CQTT Khối Cơ quan.
- Không để phiếu Khối Cơ quan đi thẳng từ CQ sang CQTT, bỏ qua Tổ giúp việc.
- CQTT chỉ chấm điểm/tính Ki cho Khối Cơ quan; với Khối Đơn vị, CQTT chỉ tiếp nhận kết quả BCL để trình ký GĐ.
- Giữ nguyên dữ liệu mẫu và các thao tác đã có ngoài phạm vi tách luồng.
- Không force-push; sau khi kiểm thử mới đồng bộ lên repository Lovable.

## Review Focus

- Phiếu Khối Đơn vị không xuất hiện trong inbox Tổ giúp việc và chỉ xuất hiện ở CQTT sau khi BCL trình ký công văn — test tại Task 2.
- Phiếu Khối Cơ quan xuất hiện đúng inbox CQTT sau khi Văn phòng Tổ giúp việc gửi — test tại Task 2.
- Chuyển vai trò không làm đổi `block` hoặc làm mất phiếu — test tại Task 3.
- Trạng thái “Chờ CQTT đánh giá”, “Chờ CQ/CQĐV phản hồi”, “Đã trình CQTT” không bị trộn giữa hai khối — test tại Task 2.
- Tổng hợp KPI/KI và nút trình ký chỉ hiện ở đúng khối — test tại Task 3.

### Task 1: Chuẩn hóa mô hình luồng theo khối

**Files:**
- Modify: `src/lib/workflow.ts`
- Modify: `src/lib/evaluation.ts`
- Modify: `src/components/EvaluationProvider.tsx`
- Test: `src/test/workflow.node.test.mjs`, `src/test/workflow-config.test.ts`, `src/test/evaluation-handoff.test.ts`

**Interfaces:**
- Produces `flowForBlock(block)`/cấu hình stage có thể xác định bước kế tiếp cho từng khối.
- Produces adapter chuyển các bước cũ `cqtt`, `cqtt_report` sang bước CQTT mới khi khởi tạo dữ liệu.

- [ ] **Step 1: Write failing tests** cho stage order của hai khối: Khối Đơn vị có `self → office(BCL) → dispatch(BCL công văn) → council(CQTT tiếp nhận) → ceo`; Khối Cơ quan có `self → office → support → council → ceo`.
- [ ] **Step 2: Run focused tests** và xác nhận thất bại vì cấu hình hiện tại còn dùng chung/alias bước cũ.
- [ ] **Step 3: Implement** bộ cấu hình/adapter theo block, giữ `cqtt` chỉ là dữ liệu legacy; bổ sung cờ kết quả đơn vị đã chuyển CQTT sau trình ký công văn.
- [ ] **Step 4: Run focused tests** và xác nhận hai stage graph độc lập.
- [ ] **Step 5: Commit** `refactor: separate evaluation workflows by block`.

### Task 2: Tách inbox, bộ lọc và chuyển trạng thái

**Files:**
- Modify: `src/routes/index.tsx`
- Modify: `src/lib/cqtt-filter.ts`
- Modify: `src/lib/office-filter.ts`
- Modify: `src/components/AssessmentSummary.tsx`
- Test: `src/test/cqtt-filter.test.ts`, `src/test/office-summary.test.ts`, `src/test/support-team.test.ts`, `src/test/app-routing.test.tsx`

**Interfaces:**
- Consumes stage graph from Task 1.
- Produces role/block inbox selectors that only return records belonging to the active flow.

- [ ] **Step 1: Write failing tests** cho CQTT nhận đúng phiếu Khối Cơ quan ở bước `council`, nhận phiếu Khối Đơn vị chỉ sau khi BCL trình ký công văn, Ban Chiến lược nhận đúng phiếu Khối Đơn vị ở bước `office`, và Văn phòng Tổ giúp việc chỉ gửi phiếu Khối Cơ quan.
- [ ] **Step 2: Run tests** và ghi nhận các phiếu đang bị đếm nhầm “Đã trình CQTT” hoặc không xuất hiện.
- [ ] **Step 3: Implement** bộ lọc theo cặp `(block, stage)` và cờ “đã trình ký công văn/chuyển CQTT”, thay các điều kiện rải rác `previewRole === ...` bằng predicate dùng chung.
- [ ] **Step 4: Run focused tests** cho toàn bộ inbox/status.
- [ ] **Step 5: Commit** `fix: isolate block inboxes and statuses`.

### Task 3: Tách giao diện thao tác, tổng hợp và trình ký

**Files:**
- Modify: `src/components/AppShell.tsx`
- Modify: `src/components/AssessmentSummary.tsx`
- Modify: `src/components/AggregateForm.tsx`
- Modify: `src/routes/danh-gia.$id.tsx`
- Modify: `src/routes/soan-trinh-ky-bcl.tsx`
- Modify: `src/routes/soan-trinh-ky-gd.tsx`
- Test: `src/test/assessment-summary.test.tsx`, `src/test/director-signing-ui.test.tsx`, `src/test/performer-role-split.test.ts`

**Interfaces:**
- Consumes block-specific inbox predicates from Task 2.
- Produces UI rules: Khối Đơn vị có Ban Chiến lược tổng hợp và nút Trình ký công văn; CQTT Khối Cơ quan chỉ xem/tiếp nhận kết quả đơn vị và trình ký GĐ; Khối Cơ quan có Tổ giúp việc, CQTT chấm điểm và TGĐ.

- [ ] **Step 1: Write failing UI tests** kiểm tra tab/nút theo từng block và vai trò, đặc biệt nút BCL “Trình ký công văn” và màn CQTT tiếp nhận kết quả Khối Đơn vị.
- [ ] **Step 2: Run tests** để xác nhận các nút/tab đang lẫn giữa hai luồng.
- [ ] **Step 3: Implement** ẩn/hiện tab, nút tổng hợp, nút trình ký theo block; giữ màn chi tiết khi đổi vai trò.
- [ ] **Step 4: Run focused UI tests**.
- [ ] **Step 5: Commit** `fix: separate block-specific evaluation actions`.

### Task 4: Build, regression test và publish

**Files:**
- Modify: `spa` build output generated at `build-review/index.html`

- [ ] **Step 1:** Run targeted tests from Tasks 1–3.
- [ ] **Step 2:** Run `npm test` and record any pre-existing failures separately.
- [ ] **Step 3:** Run `npm run build:web`.
- [ ] **Step 4:** Sync only the `review-source` application tree to the Lovable-connected repository.
- [ ] **Step 5:** Push without force-push and verify `refs/heads/main`.
- [ ] **Step 6:** Publish the latest deployment in Lovable.
