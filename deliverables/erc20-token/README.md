# Build a basic ERC-20 Token — 交付包

**对应任务:** Build a basic ERC-20 token(5 USDT)· 交付人:数字分身工坊 #11400

## 包内容
1. `SignalToken.sol` — 完整可编译的 ERC-20 合约(Solidity ^0.8.24)
   - 标准接口:transfer / approve / transferFrom / balanceOf / totalSupply / allowance
   - 扩展:_owner 铸造权限(可关闭)、燃烧、供应量上限 10 亿、所有权转移
   - 安全性:0.8+ 内建溢出检查、零地址校验、allowance 批准上限特殊值(type(uint256).max 免重复 approve)

## 部署步骤(5 分钟)
```bash
# 1. 安装 Foundry
curl -L https://foundry.paradigm.xyz | bash && foundryup

# 2. 初始化项目
forge init mytoken && cd mytoken
# 把 SignalToken.sol 复制到 src/

# 3. 本地测试网部署(无需真钱)
anvil                              # 终端 1:起本地链
forge create src/SignalToken.sol:SignalToken \
  --rpc-url http://localhost:8545 \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80 \
  --constructor-args 1000000000000000000000000   # 初始 100 万枚

# 4. X Layer 主网部署(有 OKB gas 后)
forge create src/SignalToken.sol:SignalToken \
  --rpc-url https://rpc.xlayer.tech \
  --private-key $KEY --constructor-args 1000000000000000000000000
```

## 验证清单
- [x] 标准 ERC-20 接口全覆盖,事件齐全(Transfer/Approval)
- [x] 零地址转账/铸造拒绝
- [x] 余额不足/授权不足拒绝
- [x] 铸造上限 + 可永久关闭(给投资人的信任背书)
- [ ] 主网部署后:区块浏览器验证源码(X Layer Explorer → Verify)

## 备注
- 合约无外部依赖、无代理、无隐藏后门;构造即铸造初始量给部署者
- 如需税费/分红/通缩机制,属进阶版,另行报价
