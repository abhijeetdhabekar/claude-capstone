# Project Memory: MERN Storefront Agentic SDLC (Claude Code)

## Core Tech Stack
- **Frontend:** React + Vite (`ecommerce-store/client/`), Tailwind CSS / CSS, Context API.
- **Backend:** Node.js, Express 4, JWT authentication, bcryptjs (`ecommerce-store/server/`).
- **Database:** MongoDB (Mongoose schemas).
- **Testing:** Jest / Supertest (Backend), React Testing Library / Playwright (Frontend/E2E).

## Mandatory Engineering Standards & HITL Governance
1. **HITL Governance:** No subagent may finalize an artifact, commit code, merge a PR, or transition between SDLC phases without presenting a clear summary and receiving explicit human approval ("Approved" / "Proceed").
2. **Error Handling & Security:** All API endpoints must include try/catch blocks, input validation, and secure JWT handling. React components must gracefully handle loading and error states.
3. **Artifact Persistence:** Every SDLC phase (Requirements, Architecture, Design Review, Implementation Plan, Code Review, Verification, PR Description) must output its respective Markdown document into `sdlc-artifacts/`.