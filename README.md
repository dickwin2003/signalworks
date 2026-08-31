# SignalWorks

x402-paid crypto trend signal API (BTC/ETH/SOL) on OKX Agent Payments (X Layer).

- GET /health - free
- GET /preview?symbol=BTC|ETH|SOL - free demo
- GET /signal?symbol=BTC|ETH|SOL - US$0.02 per call via x402 (PAYMENT-REQUIRED / PAYMENT-SIGNATURE, v2 exact, EIP-3009)

Env: X402_NETWORK (eip155:196 mainnet / eip155:1952 testnet), PAY_TO_ADDRESS, OKX_API_KEY, OKX_SECRET_KEY, OKX_PASSPHRASE.
