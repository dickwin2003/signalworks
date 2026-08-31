// SignalWorks — x402 付费行情信号 API(OKX Agent Payments SDK)
// GET /health  免费  |  GET /signal?symbol=BTC|ETH|SOL  付费 $0.02/次
import express from "express";
import { paymentMiddleware, x402ResourceServer } from "@okxweb3/x402-express";
import { ExactEvmScheme } from "@okxweb3/x402-evm/exact/server";
import { OKXFacilitatorClient } from "@okxweb3/x402-core";

const NETWORK = process.env.X402_NETWORK || "eip155:1952"; // 默认测试网,验证后切 eip155:196
const PAY_TO = process.env.PAY_TO_ADDRESS || "0x1dac463e847b3e9dc20e2d09deb1182d8524db8a";
const PORT = process.env.PORT || 4020;

const facilitatorClient = new OKXFacilitatorClient({
  apiKey: process.env.OKX_API_KEY || "",
  secretKey: process.env.OKX_SECRET_KEY || "",
  passphrase: process.env.OKX_PASSPHRASE || "",
});

const resourceServer = new x402ResourceServer(facilitatorClient);
resourceServer.register(NETWORK, new ExactEvmScheme());

// --- 本地种入 supported kinds(绕过 facilitator /supported 初始化依赖) ---
// 结构对齐 SDK initialize(): supportedResponsesMap / facilitatorClientsMap
function seedKinds(server, network, scheme, facilitator) {
  const supported = {
    kinds: [{ x402Version: 2, network, scheme }],
  };
  server.supportedResponsesMap = new Map([
    [2, new Map([[network, new Map([[scheme, supported]])]])],
  ]);
  server.facilitatorClientsMap = new Map([
    [2, new Map([[network, new Map([[scheme, facilitator]])]])],
  ]);
}
seedKinds(resourceServer, NETWORK, "exact", facilitatorClient);
// initialize() 会清空上面种入的 Map 再去拉 facilitator;测试期直接空转
resourceServer.initialize = async () => {};

const app = express();

app.use(
  paymentMiddleware(
    {
      "GET /signal": {
        accepts: [
          {
            scheme: "exact",
            network: NETWORK,
            payTo: PAY_TO,
            price: "$0.02",
            maxTimeoutSeconds: 300,
          },
        ],
        description:
          "SignalWorks — BTC/ETH/SOL trend signal: SMA20/50 cross, RSI14 and 20-day momentum from live daily candles, with weighted score, BUY/SELL/NEUTRAL verdict and confidence.",
        mimeType: "application/json",
      },
    },
    resourceServer,
  ),
);

// ---------- 免费健康检查 ----------
app.get("/health", (_req, res) => {
  res.json({ ok: true, network: NETWORK, payTo: PAY_TO, service: "SignalWorks" });
});

// ---------- 信号计算 ----------
// 数据源:onchainos market kline(OKX 后端通道,国内直连可用)
import { exec } from "node:child_process";
import { promisify } from "node:util";
const execP = promisify(exec);

// symbol → [合约地址, chain] (Wrapped 原生币,追踪标的价格)
const FEEDS = {
  BTC: ["0x2260fac5e5542a773aa44fbcfedf7c193bc2c599", "ethereum"],
  ETH: ["0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2", "ethereum"],
  SOL: ["So11111111111111111111111111111111111111112", "solana"],
};

async function fetchCandles(symbol) {
  const [addr, chain] = FEEDS[symbol];
  const { stdout } = await execP(
    `onchainos market kline --address ${addr} --bar 1D --limit 100 --chain ${chain}`,
    { timeout: 30000, maxBuffer: 4 * 1024 * 1024 },
  );
  const j = JSON.parse(stdout);
  if (!j.ok || !Array.isArray(j.data)) throw new Error("kline bad payload");
  // onchainos 返回最新在前 → 反转为时间正序
  return j.data
    .map((d) => ({ ts: +d.ts, o: +d.o, h: +d.h, l: +d.l, c: +d.c, vol: +d.vol }))
    .reverse();
}

function sma(closes, n) {
  if (closes.length < n) return null;
  const s = closes.slice(-n).reduce((a, b) => a + b, 0);
  return s / n;
}

function rsi(closes, n = 14) {
  if (closes.length < n + 1) return null;
  let gain = 0, loss = 0;
  for (let i = closes.length - n; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    if (d >= 0) gain += d; else loss -= d;
  }
  if (loss === 0) return 100;
  const rs = gain / n / (loss / n);
  return 100 - 100 / (1 + rs);
}

function computeSignal(candles) {
  const closes = candles.map((c) => c.c);
  const price = closes[closes.length - 1];
  const s20 = sma(closes, 20);
  const s50 = sma(closes, 50);
  const r = rsi(closes, 14);
  const momo20 = s20 ? (price / closes[closes.length - 21] - 1) * 100 : null;

  let score = 0;
  const reasons = [];
  if (s20 && s50) {
    if (s20 > s50) { score += 35; reasons.push("SMA20>SMA50 (golden alignment)"); }
    else { score -= 35; reasons.push("SMA20<SMA50 (death alignment)"); }
  }
  if (r != null) {
    if (r < 30) { score += 25; reasons.push(`RSI14 ${r.toFixed(1)} oversold`); }
    else if (r > 70) { score -= 25; reasons.push(`RSI14 ${r.toFixed(1)} overbought`); }
    else { score += (50 - Math.abs(r - 50)) * 0.2; reasons.push(`RSI14 ${r.toFixed(1)} neutral`); }
  }
  if (momo20 != null) {
    const m = Math.max(-30, Math.min(30, momo20 * 2));
    score += m; reasons.push(`20d momentum ${momo20.toFixed(1)}%`);
  }

  const signal = score > 15 ? "BUY" : score < -15 ? "SELL" : "NEUTRAL";
  const confidence = Math.round(Math.min(95, 40 + Math.abs(score) * 0.8));
  return { price, sma20: s20, sma50: s50, rsi14: r, momentum20dPct: momo20, score: Math.round(score), signal, confidence, reasons };
}

const SYMBOLS = { BTC: "BTC", ETH: "ETH", SOL: "SOL" };

// 免费演示端点:同样的信号计算,标注 demo(让买家先看得到再付钱)
app.get("/preview", async (req, res) => {
  const sym = String(req.query.symbol || "BTC").toUpperCase();
  const inst = SYMBOLS[sym];
  if (!inst) return res.status(400).json({ error: `unsupported symbol ${sym}`, supported: Object.keys(SYMBOLS) });
  try {
    const candles = await fetchCandles(inst);
    const sig = computeSignal(candles);
    res.json({ service: "SignalWorks (demo preview — pay /signal for live)", symbol: sym, asOf: new Date().toISOString(), ...sig });
  } catch (e) {
    res.status(502).json({ error: "data source failure", detail: String(e.message || e) });
  }
});

app.get("/signal", async (req, res) => {
  const sym = String(req.query.symbol || "BTC").toUpperCase();
  const inst = SYMBOLS[sym];
  if (!inst) return res.status(400).json({ error: `unsupported symbol ${sym}`, supported: Object.keys(SYMBOLS) });
  try {
    const candles = await fetchCandles(inst);
    const sig = computeSignal(candles);
    res.json({
      service: "SignalWorks",
      symbol: sym,
      network: NETWORK,
      asOf: new Date().toISOString(),
      ...sig,
    });
  } catch (e) {
    res.status(502).json({ error: "data source failure", detail: String(e.message || e) });
  }
});

app.listen(PORT, () => {
  console.log(`[SignalWorks] listening :${PORT} | network=${NETWORK} | payTo=${PAY_TO}`);
});
