// 本地 facilitator 验证桩 —— 证明卖家可以独立验证 x402 exact(EIP-3009)付款授权
import { verifyTypedData, recoverTypedDataAddress } from "viem";

const hdr = process.argv[2] || "";
if (!hdr) { console.error("usage: node facilitator-stub.mjs <authorization_header base64>"); process.exit(1); }

const payload = JSON.parse(Buffer.from(hdr, "base64").toString("utf8"));
const acc = payload.accepted;               // 402 里的收款条款
const auth = payload.payload.authorization; // EIP-3009 authorization
const sig = payload.payload.signature;

console.log("== 付款授权内容 ==");
console.log("payer (from):", auth.from);
console.log("payee (to):  ", auth.to, acc.payTo === auth.to ? "✓ 与 402 要求一致" : "✗ 不一致!");
console.log("amount:      ", auth.value, "(要求", acc.amount + ")", auth.value === acc.amount ? "✓" : "✗");
console.log("asset:       ", acc.asset, "| network:", acc.network);
console.log("nonce:       ", auth.nonce.slice(0, 18) + "...");
console.log("validAfter:  ", auth.validAfter, "| validBefore:", auth.validBefore, "(now:", Math.floor(Date.now() / 1000) + ")");

const domain = {
  name: acc.extra.name,
  version: acc.extra.version,
  chainId: Number(acc.network.split(":")[1]),
  verifyingContract: acc.asset,
};
const types = {
  TransferWithAuthorization: [
    { name: "from", type: "address" },
    { name: "to", type: "address" },
    { name: "value", type: "uint256" },
    { name: "validAfter", type: "uint256" },
    { name: "validBefore", type: "uint256" },
    { name: "nonce", type: "bytes32" },
  ],
};
const now = BigInt(Math.floor(Date.now() / 1000));
const timeOk = now >= BigInt(auth.validAfter) && now <= BigInt(auth.validBefore);

const valid = await verifyTypedData({ address: auth.from, domain, types, primaryType: "TransferWithAuthorization", message: auth, signature: sig });
const recovered = valid ? auth.from : await recoverTypedDataAddress({ domain, types, primaryType: "TransferWithAuthorization", message: auth, signature: sig }).catch(() => "不可恢复");

console.log("== 验证结果 ==");
console.log("EIP-712 签名有效性:", valid ? "✓ 有效,签名者即 payer" : "✗ 无效 (恢复出的签名者: " + recovered + ")");
console.log("时间窗:", timeOk ? "✓ 在有效期内" : "✗ 过期/未生效");
console.log("verifyingContract 域:", domain.name, "v" + domain.version, "| chain", domain.chainId);
console.log(valid && timeOk ? "== 可进入结算:transferWithAuthorization(" + auth.from + " → " + auth.to + ", " + auth.value + ") ==" : "== 拒绝结算 ==");
