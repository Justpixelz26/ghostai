# At launch

1. Edit `src/config.ts`: `contractAddress`, `xHandle`, `feeWallet`, `developmentWallet`.
2. Set `SOLANA_RPC_URL` to a private endpoint. The public ones are too limited for the treasury page once there is traffic.
3. Deploy, open `/app/treasury`, make one small claim, and compare the figures with Solscan before sharing the page.

The tracker reads the latest 100 transactions of each wallet and says so on the page. It counts fees paid in SOL. If the token uses a custom pair, fees arrive in that pair's token and are not counted yet.
