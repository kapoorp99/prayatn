# Contributing to Prayatn

Thank you for your interest in contributing to Prayatn! We welcome issues, bug reports, documentation updates, and pull requests.

## How to Contribute

### 1. Reporting Bugs
- Search the issue tracker to check if the bug has already been reported.
- If not, create a new issue using the **Bug report** template, providing clear logs and steps to reproduce.

### 2. Suggesting Features
- Open a **Feature request** issue detailing the problem, solution, and alternatives you've considered.

### 3. Pull Requests
- Fork the repository and create your branch from `dev`.
- Clean code formatting is enforced via Prettier and ESLint. Run `npm run lint` before committing.
- Ensure that the build compiles with `npm run build` and tests pass via `npm run test`.
- Open a PR against the `dev` branch. Provide details on changes and how they were tested.

## Coding Style
- Write clean, self-documenting code.
- Write unit tests for new service classes and functions where applicable.
- Document any environment variable additions in `.env.example`.
