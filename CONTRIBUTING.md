# Contributing to QuickSign

Thanks for considering contributing to **QuickSign**! Bug reports, feature ideas, security hardening, and pull requests are all welcome.

## Local Development

1. Fork and clone the repository:
   ```bash
   git clone https://github.com/amrans20/quicksign-oss.git
   cd quicksign-oss
   ```
2. Install dependencies (Node.js 18+ required):
   ```bash
   npm install
   cp .env.example .env
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Run the automated test suite:
   ```bash
   npm test
   ```

## Pull Request Guidelines

- Keep PRs focused on a single bug fix or feature.
- Add or update tests in `tests/` for any behavior change.
- Make sure `npm test` passes locally before opening your PR.
- Use clear commit messages (Conventional Commits style: `feat:`, `fix:`, `docs:`, `chore:`).
- Never commit `.env` files, personal PDFs, or hardcoded secrets.

## Reporting Issues

When opening an issue, please include:
- Node.js version and OS
- Steps to reproduce
- Expected vs. actual behavior (and any relevant logs)
