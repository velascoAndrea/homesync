# HomeSync

HomeSync coordinates shared pet care and household chores, so everyone at home knows what is due, who is on it, and what is already done. When someone can't make it, they hand it off and someone else takes it.

Built for the AWS **Amplify Your Ideas** hackathon (Daily life enhancement) with the new **AWS Amplify (Gen 3)**. The interface is in Guatemalan Spanish.

> Work in progress. This README grows with each phase; the full version (architecture, demo, costs) comes before the January 15, 2027 deadline.

## Stack

- **Frontend:** Vue 3, Vite, TypeScript, Vue Router, Pinia, Lucide icons, Nunito.
- **Backend:** AWS Amplify Gen 3: managed PostgreSQL with row-level security, BetterAuth sign-in (email code, Google) and the data API.
- **Tests:** Vitest.

## Run it locally

Requirements: Node.js 24 (`nvm use`), Docker, and AWS CLI v2 with `aws amplifygen3`.

```bash
npm install
aws amplifygen3 local run   # starts the local backend (Docker) and the Vite dev server
```

The local backend needs no AWS account. Sign-in emails go to the local Mailpit inbox that `local run` prints.

## Checks

```bash
npm test            # unit and component tests
npm run type-check
npm run lint
npm run build
```

## Docs

- [Agent Toolkit evidence](docs/agent-toolkit-evidence.md)
- [Costs and AWS Budgets alarm](docs/costos.md) (Spanish)

## License

[MIT](LICENSE)
