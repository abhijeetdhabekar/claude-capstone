# Agentic SDLC Capstone Walkthrough & Evidence Log (Claude Code CLI)

## Phase 0: Workspace Setup, Harness Scaffolding & MERN Verification
- **Claude Code Best Practice Applied:** Project-wide memory configuration via `CLAUDE.md` and harness directory scaffolding (`.claude/agents/`, `.claude/skills/`, `.claude/hooks/`, `sdlc-artifacts/`) tailored for Claude Code v2.1.281.
- **Artifacts Created:**
  - `CLAUDE.md`
  - Scaffolding directories for custom subagents, skills, hooks, and artifacts.
  - `CAPSTONE_WALKTHROUGH.md`
- **HITL Approval Gate:** 
  - **Verified By:** Human (Quality Engineer)
  - **Approval Status:** Approved setup and workspace structure. Ready to proceed to Step 1 (Requirements & Dual-Source User Story Ingestion).

  ## Phase 1: Requirements & Dual-Source User Story Ingestion
- **Claude Code Best Practice Applied:** Custom Subagent (`.claude/agents/requirements-analyst.md`) with least-privilege tool allowlisting (`tools: [View, GlobTool, GrepSearch, FileEdit]`) and project memory inheritance (`memory: project`).
- **Artifacts Created:**
  - `.claude/agents/requirements-analyst.md`
  - `.claude/skills/requirements-validator.md`
  - `sdlc-artifacts/requirements.md` (Functional & Non-Functional requirements, Acceptance Criteria).
- **HITL Approval Gate:** 
  - **Verified By:** Human (Product Owner / Quality Engineer)
  - **Approval Status:** Approved requirements. Ready to proceed to Step 2 (Architecture Design).

  ## Phase 2: Architecture Design
- **Claude Code Best Practice Applied:** Custom Subagent (`.claude/agents/architect.md`) with scoped tools and project memory inheritance, paired with a custom validation skill (`.claude/skills/architecture-validator.md`).
- **Artifacts Created:**
  - `.claude/agents/architect.md`
  - `.claude/skills/architecture-validator.md`
  - `sdlc-artifacts/architecture.md` (System component diagram, Mongoose schema, API contracts, React state architecture).
- **HITL Approval Gate:** 
  - **Verified By:** Human (Systems Architect)
  - **Approval Status:** Approved MERN architecture. Ready to proceed to Step 3 (Design Review).

  ## Phase 3: Design Review & Security Hardening
- **Claude Code Best Practice Applied:** Custom Security Reviewer Subagent (`.claude/agents/security-reviewer.md`) and custom validation skill (`.claude/skills/design-review-validator.md`) targeting JWT validation and IDOR prevention.
- **Artifacts Created:**
  - `.claude/agents/security-reviewer.md`
  - `.claude/skills/design-review-validator.md`
  - `sdlc-artifacts/design-review.md` (Security risk analysis, IDOR mitigations, indexing strategy, edge-case resolutions).
- **HITL Approval Gate:** 
  - **Verified By:** Human (Security & Architecture Reviewer)
  - **Approval Status:** Approved design review findings. Ready to proceed to Step 4 (Implementation Planning).

  ## Phase 4: Implementation Planning
- **Claude Code Best Practice Applied:** Custom Scrum Master Subagent (`.claude/agents/scrum-master.md`) and validation skill (`.claude/skills/impl-plan-validator.md`) for dependency-ordered task breakdown.
- **Artifacts Created:**
  - `.claude/agents/scrum-master.md`
  - `.claude/skills/impl-plan-validator.md`
  - `sdlc-artifacts/impl-plan.md` (Prioritized task list covering backend models, controllers, frontend context, UI components, and tests).
- **HITL Approval Gate:** 
  - **Verified By:** Human (Engineering Lead)
  - **Approval Status:** Approved implementation plan. Ready to proceed to Step 5 (Implementation).

  ## Phase 5: Implementation
- **Claude Code Best Practice Applied:** Custom Full-Stack Coder Subagent (`.claude/agents/coder.md`) with file editing and shell command capabilities for incremental MERN implementation.
- **Artifacts Created / Modified:**
  - `.claude/agents/coder.md`
  - `backend/models/Wishlist.js` (or server equivalent)
  - `backend/controllers/wishlistController.js`
  - `backend/routes/wishlistRoutes.js`
  - `frontend/src/services/wishlistService.js` (or client equivalent)
  - `frontend/src/context/WishlistContext.jsx`
  - `frontend/src/components/WishlistButton.jsx`
  - `frontend/src/pages/WishlistPage.jsx`
- **HITL Approval Gate:** 
  - **Verified By:** Human (Lead Developer)
  - **Approval Status:** Approved full-stack implementation. Ready to proceed to Step 6 (Code Review).

  ## Phase 6: Code Review
- **Claude Code Best Practice Applied:** Read-only Code Reviewer Subagent (`.claude/agents/code-reviewer.md`) with restricted tools (`tools: [View, GlobTool, GrepSearch]`) for secure peer auditing.
- **Artifacts Created:**
  - `.claude/agents/code-reviewer.md`
  - `.claude/skills/code-review-validator.md`
  - `sdlc-artifacts/code-review.md` (7-point evaluation report covering correctness, security, error handling, DRY, etc.).
- **HITL Approval Gate:** 
  - **Verified By:** Human (Staff Quality Engineer)
  - **Approval Status:** Approved code review. Ready to proceed to Step 7 (Verification & Testing).

  ## Phase 7: Verification & Testing
- **Claude Code Best Practice Applied:** Custom QA Engineer Subagent (`.claude/agents/qa-engineer.md`) with Bash test execution capabilities for automated verification.
- **Artifacts Created / Modified:**
  - `.claude/agents/qa-engineer.md`
  - `.claude/skills/verification-validator.md`
  - `backend/tests/wishlist.test.js` (or server equivalent)
  - `sdlc-artifacts/verification-report.md` (Test execution logs and verification evidence).
- **HITL Approval Gate:** 
  - **Verified By:** Human (QA Lead)
  - **Approval Status:** Approved verification report and passing test suites. Ready to proceed to Step 8 (PR Creation).