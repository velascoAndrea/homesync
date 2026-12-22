# HomeSync

HomeSync coordinates shared pet care and household chores, so everyone at home knows what is due, who is on it, and what is already done. When someone can't make it, they hand it off and someone else takes it.

Built for the AWS **Amplify Your Ideas** hackathon (Daily life enhancement) with the new **AWS Amplify (Gen 3)**. The interface is in Guatemalan Spanish.

> Work in progress. This README grows with each phase; the full version (architecture, demo, costs) comes before the January 15, 2027 deadline.

## Stack

- **Frontend:** Vue 3, Vite, TypeScript, Vue Router, Pinia, Lucide icons, Nunito.
- **Backend:** AWS Amplify Gen 3: managed PostgreSQL with row-level security, passwordless sign-in with an emailed code, and the data API. Rules that must hold (one household per person, who can remove whom) run as SQL functions in the database.
- **Tests:** Vitest.

## Run it locally

Requirements: Node.js 24 (`nvm use`), Docker, and AWS CLI v2 with `aws amplifygen3`.

```bash
npm install
aws amplifygen3 local run   # starts the local backend (Docker) and the Vite dev server
npm run seed                # demo "Casa López": Sofía, Ana, Luis, Mamá, Luna and Michi
```

The local backend needs no AWS account. Sign-in emails go to the local Mailpit inbox that `local run` prints (http://localhost:8025): sign in as `sofia@casalopez.test` and read the code there. The demo invite code is `K7P-42Q`.

## Checks

```bash
npm test                  # unit and component tests
npm run test:integration  # real users against the local backend (needs `aws amplifygen3 local run`)
npm run type-check
npm run lint
npm run build
```

## Docs

- [Agent Toolkit evidence](docs/agent-toolkit-evidence.md)
- [Data model and security](docs/datos.md) (Spanish)
- [Costs and AWS Budgets alarm](docs/costos.md) (Spanish)

## License

[MIT](LICENSE)
