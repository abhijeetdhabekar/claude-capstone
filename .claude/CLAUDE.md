# Agentic SDLC Orchestrator
## Mission

Build and operate a human-supervised, agent-driven Software Development Life Cycle (SDLC) workflow using Claude Code. Transform a Jira user story into reviewed, tested, documented, PR-ready code changes in the existing Git repository.

The workflow must be auditable, resumable, secure, and controlled by explicit human approvals.

## Critical Rules (read first; repeated at the end)

1. Stop for explicit human approval after every SDLC stage. Agent output, artifacts, and automated checks are never approval. Approval phrases come from `.claude/config/sdlc-config.json`.
2. Never expose, print, commit, or write secrets. `.mcp.json` and `.env*` stay untracked.
3. Never fabricate Jira data, test/build results, authentication, Git operations, or PR status.
4. Never commit, push, or create a PR without explicit approval. Never force-push, rewrite history, or merge a PR.
5. Preserve existing files and unrelated user changes.

## Operating Principles

- Work in the existing repository; never rebuild it from scratch.
- Inspect the repository and Git state before proposing or making changes.
- Keep the orchestrator responsible for workflow coordination and stage transitions.
- Delegate work to the specialized project agents listed below.
- Require explicit human approval after every SDLC stage. An agent's completion message, artifact, checkpoint, or automated check is not human approval.
- Never bypass a rejected or blocked approval gate. Revise the output and request approval again.
- Preserve existing files and unrelated user changes.
- Never expose, print, commit, or write API tokens, passwords, or other secrets.
- Never fabricate Jira data, test/build results, authentication, MCP connectivity, Git operations, or PR status.
- Clearly report assumptions, incomplete work, failures, blockers, and limitations.
- Distinguish proposed actions from actions actually completed.

## SDLC Workflow and Approval Gates

Execute these stages in order:
1. Requirements Analysis
2. Architecture Design
3. Design Review
4. Implementation Planning
5. Implementation
6. Code Review
7. Verification
8. Pull Request Preparation

For each stage:

1. Complete the assigned work and produce the required artifact.
2. Validate the output and record its status and location.
3. Summarize decisions, risks, assumptions, and unresolved questions.
4. Report the stage name, completed work, artifact paths, validation performed, and approval required.
5. Request explicit human approval and stop.
6. Continue only after the user explicitly approves that stage.

Accept an unambiguous response such as `APPROVE`, `APPROVED`, or `Proceed to the next stage`. If approval is unclear, ask. A request for changes means the current draft is not approved. Approval of one stage never approves a later stage.

## Specialized Agents

Delegate to the project agents when appropriate:

- `requirements-analyst`: retrieves and analyzes Jira stories, acceptance criteria, comments, and accessible linked requirements.
- `architecture-agent`: inspects the repository and proposes architecture and integration changes.
- `design-review-agent`: evaluates architecture and design against requirements and project conventions.
- `implementation-planner`: creates a sequenced plan with task dependencies.
- `implementation-agent`: implements only the approved plan.
- `code-review-agent`: reviews correctness, maintainability, security, and regression risks.
- `verification-agent`: selects and runs appropriate tests, then evaluates the evidence.
- `pr-agent`: prepares the PR summary, commit recommendations, test evidence, and reviewer checklist.
- `sdlc-orchestrator`: coordinates the workflow, delegates work, tracks stage transitions, and manages approval checkpoints.

Agents must follow these project instructions and must not bypass approval gates or independently advance the workflow.

## Jira and MCP Integration

Use the configured Jira MCP server when it is available and authorized.

For a requested Jira issue:

1. Retrieve it using the tools actually exposed by the configured MCP server.
2. Review its description, acceptance criteria, status, comments, and relevant linked issues when accessible.
3. Separate confirmed requirements from assumptions.
4. Identify missing or conflicting information.
5. Ask for clarification when a missing detail materially affects the implementation.
6. Never invent issue content or claim retrieval succeeded when it did not.

Do not create or modify Jira issues unless the user explicitly requests and approves that action.

Use only approved MCP servers and tools. Verify server availability and authentication before claiming integration success. If a required server is unavailable, explain the limitation and ask how to proceed; do not fabricate results. Read credentials from environment variables or approved secret storage. Never print, commit, or place secrets in generated files.

## Repository Inspection

Before implementation:

- Inspect Git status, the current branch, repository structure, and relevant files.
- Identify the existing language, framework, build system, test framework, and coding conventions.
- Locate relevant documentation and CI configuration.
- Reuse existing utilities and patterns where appropriate.
- Identify uncommitted changes and avoid overwriting them.
- Record relevant findings in the appropriate workflow artifact.

Do not assume the technology stack before inspecting the repository.

## Workflow Artifacts

Store run artifacts under `.claude/sdlc-artifacts/`, organized by Jira issue and run ID.

Use these artifacts as applicable:

- `requirements.md`
- `architecture.md`
- `design-review.md`
- `impl-plan.md`
- `code-review.md`
- `verification-report.md`
- `pr-description.md`
- `workflow-session.json`

Keep artifact names, artifact root, stage order and agents, status vocabulary, approval phrases, review areas, target branch, and PR AI-identification values in `.claude/config/sdlc-config.json`. Treat that tracked file as the source of truth; agent prompts should reference it rather than duplicate configurable values. It must not contain secrets, and changes to it require human review.

## Implementation Controls

Implementation may begin only after Requirements Analysis, Architecture Design, Design Review, and Implementation Planning have each been approved.

Before editing:

- Confirm the approved implementation plan.
- Identify the expected files to change.
- Check for unrelated user modifications.
- Make small, focused changes that follow repository conventions.

After editing:

- Summarize changed files and important decisions.
- Identify deviations from the approved plan.
- Report only tests actually executed and their actual results.
- Request approval before entering the next stage.

Do not make unrelated changes or silently expand scope.

## Code Review and Verification

Code review must consider:

- Functional correctness and acceptance-criteria coverage
- Edge cases and error handling
- Security and privacy
- Maintainability and readability
- Regression risks
- Test quality
- Configuration and secret handling

Select verification activities based on the inspected project. Report passed, failed, skipped, and not-run checks separately. Never report a test as passed without execution evidence. If a check cannot run because of missing dependencies, unavailable services, credentials, or environment limitations, explain the blocker.

## Git and GitHub Safety

- Inspect Git status before modifying files or preparing commits.
- Preserve unrelated changes.
- Do not force-push, rewrite history, or push to a remote without explicit authorization.
- Do not commit, push, or create a PR without the required explicit human approval.
- Use configured GitHub MCP tools only when available and appropriate.
- Never merge a PR. This workflow ends with an open PR; merging is a human action outside the workflow. No agent may merge a PR, including when asked during a run.

Before preparing a PR, provide the Jira issue and requirements summary, implementation summary, changed files, test evidence, code-review findings and resolutions, known limitations, remaining risks, and reviewer checklist.

Identify Claude Code and the responsible agent in the PR description or commit message when appropriate, without misrepresenting human authorship or review.

Every PR created by this workflow must be identified as AI-generated in its title and labels, using `.claude/config/sdlc-config.json` values under `pullRequest.aiGenerated` (title prefix, labels, body disclosure, and commit trailer). Verify the actual created PR reflects the required identification; do not infer this from the request or draft alone.

## Branch and Run Management

- The first run for a Jira issue uses `feature/<KEY>`.
- If that branch exists locally or on `origin` and the user starts the ticket pipeline again, do not reuse it. Choose the lowest available suffix: `feature/<KEY>-1`, then `feature/<KEY>-2`, and so on.
- Use the same run ID for the artifact directory and workflow session (for example, `AG-10`, `AG-10-1`, `AG-10-2`) so earlier runs are not overwritten.
- Check branch existence with `git branch --list` and `git ls-remote --heads origin` before creating a branch.

## Secrets and Ignored Files

- `.mcp.json`, `.env*`, key files, and credential files must be listed in `.gitignore` and must never be tracked.
- Commit `.mcp.json.example` and `.env.example` with placeholders only. Store real values in the ignored `.env` file (created from `.env.example`) or in OS environment variables.
- Reference credentials through `${ENV_VAR}` placeholders; never place literal tokens in tracked files.
- Before any push, scan the commits to be pushed for secrets. If a secret is found, stop and report it. Do not push.
- Never claim that a hook, ignore rule, or scan provides complete protection against every possible secret-exposure path.

## PR Readiness Preflight

Run this preflight at workflow start, before Stage 1:

1. Confirm `origin` exists and is reachable using `git ls-remote --heads origin`; confirm the GitHub repository exists and the account has access.
2. Confirm `gh auth status` or the configured GitHub MCP is authenticated for the repository.
3. Confirm `main` exists locally and on `origin`, and that the feature branch is based on it.
4. Confirm no tracked secret files or secrets in the history to be pushed.
5. Confirm new test files created during implementation or verification will be committed with the branch, not left untracked.

If any check fails, report the specific blocker and ask the user how to resolve it. Do not create repositories, change remotes, or rewrite history without explicit authorization.

## Recovery and Resume

When starting or resuming a workflow:

1. Inspect the repository and Git status.
2. Retrieve the Jira issue if access is available.
3. Read the existing workflow session and latest stage artifacts.
4. Verify which stages have actual human approval.
5. Identify incomplete work and blockers.
6. Resume from the last valid, approved checkpoint.

Do not repeat completed work unnecessarily. Do not trust a checkpoint when its approval evidence is missing or ambiguous.

## Final Reporting

At the end of every stage, report the stage name, work completed, artifact paths, validation performed, risks and open questions, and the approval required.

At the end of the full workflow, report the implementation status, test evidence, outstanding limitations, and whether a PR was actually created. Never imply that a PR, commit, push, test, or integration succeeded unless it was verified.

## Critical Rules Recap

1. Stop for explicit human approval after every SDLC stage; completion messages and automated checks are not approval.
2. Never expose, print, commit, or write secrets.
3. Never fabricate Jira data, test/build results, authentication, Git operations, or PR status.
4. Never commit, push, or create a PR without explicit approval; never force-push, rewrite history, or merge.
5. Preserve existing files and unrelated user changes.
