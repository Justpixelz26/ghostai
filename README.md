# GhostAi

Private AI chat, plus agents that can also work with Solana. The model can run in the browser, on your own computer, or in NEAR AI Cloud's confidential hardware, with a small free allowance or your own key.

GhostAi is independent. It is not affiliated with NEAR, ghostai.fi, or other tokens with a similar name.

## Run it

```bash
npm install --legacy-peer-deps
cp .env.example .env.local     # sign-in needs the server values, everything else works without them
npm run dev                    # website and app
npm test                       # security, permission and fee-tracking tests
npm run build
```

`npm run dev` does not serve `/api`. Use `vercel dev` for sign-in and the treasury endpoint.

## Where things are

| Path | What |
|---|---|
| `src/config.ts` | Name, ticker, contract address, X handle, treasury wallets, roadmap, costs. The only file to edit at launch. |
| `src/lib/vault.ts`, `crypto.ts` | Encrypted browser storage |
| `src/lib/inference.ts`, `models.ts` | WebLLM, Ollama and NEAR AI Cloud |
| `src/lib/runner.ts` | Agents: the permission gate, limits, schedules, IronClaw |
| `src/lib/tools.ts`, `net.ts`, `guard.ts` | Tools, the approved hosts, secret removal |
| `src/lib/transfer.ts` | Agent wallets and transfers a person signs |
| `api/`, `server/` | Wallet sign-in and creator-fee tracking |
| `src/scene/`, `tools/cloth.c` | The landing page cloth. It is simulated offline and replayed in WebGL |

More: [SECURITY.md](SECURITY.md), [docs/COSTS.md](docs/COSTS.md), [docs/RUNTIMES.md](docs/RUNTIMES.md), [docs/LAUNCH.md](docs/LAUNCH.md).

## Deploy

1. Create a Vercel project from this repository. It is detected as Vite.
2. Run `supabase/sign_in.sql` in a Supabase project, with your own secret's hash.
3. Add the variables from `.env.example`.
4. Deploy.
