# Contributing to SakshyaSetu

Thank you for contributing to **SakshyaSetu** — an AI-powered cyber fraud evidence intelligence and investigation-support platform.

## Engineering & Ethics Principles

1. **Investigation Support Only**: Never label individuals guilty or mark phone numbers/UPI IDs as "criminal" based solely on extracted evidence.
2. **Traceability First**: Every extracted entity, timeline event, and graph relationship must link back to a specific source evidence file and location/snippet.
3. **Never Fabricate Data**: Do not synthesize missing timestamps, confidence scores, or AI outputs when extraction fails or a provider is unavailable.
4. **Security & Privacy First**: Never commit `.env` files, API keys, service-role credentials, database dumps, or real personal/case evidence.

## Development Workflow

1. Create a local feature branch from `main` (`git checkout -b feat/short-description`).
2. Never put real credentials in `.env.example`, test fixtures, or documentation.
3. Run linting and automated tests before opening a pull request:
   - Backend: `cd backend` -> `.venv\Scripts\python.exe -m ruff check .` and `.venv\Scripts\python.exe -m pytest`
   - Frontend: `cd frontend` -> `npm run lint`, `npm run build`, and `npm test`
4. Verify `git status --short` and `git diff --cached --name-only` contain no secrets or uploaded evidence.

## Commit Conventions

Use Conventional Commits:
- `feat:` New feature
- `fix:` Bug fix
- `security:` Security hardening or fix
- `docs:` Documentation updates
- `test:` Test additions or improvements
- `refactor:` Code refactoring without behavior changes
- `chore:` Tooling, dependencies, or CI updates
