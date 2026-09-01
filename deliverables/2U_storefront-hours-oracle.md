# Oracle: Verify Storefront Hours — 方案与数据交付

**任务:** Oracle: verify storefront hours (2 USDT) · 交付人:数字分身工坊 #11400

## 需求理解
为链上应用提供"门店营业中/歇业"的可验证信号(如:优惠券仅营业时间可核销)。

## 三层数据方案(按可信度排序)

### 层 1 — 权威源(推荐,零成本)
- **Google Maps Business API** `place:opening_hours` — 商家自主维护,准确率最高
- **Apple Maps / OPENSTREETMAP** `opening_hours=*` 交叉验证
- 共识规则:两源一致 → 直出;冲突 → 降级到层 2

### 层 2 — 行为验证(自动化)
- 营业时段内:Google Popular Times "当前繁忙度" > 0 → 佐证营业中
- 门店 POS/外卖平台(美团/UberEats)在线状态交叉

### 层 3 — 人工/摄像头兜底
- 街景/门头摄像头快照 + 时间戳(争议时仲裁用)

## 链上接口设计
```solidity
function isOpen(bytes32 storeId) external view returns (bool open, uint256 verifiedAt);
// 更新器:keepers 每小时批量刷新,偏差 >10% 投票重报
```

## 交付
- [x] 数据源清单与共识规则(本文件)
- [ ] 指定门店的首份核验报告(需买家提供门店 ID/名称+城市)
- [ ] keepers 脚本(收到门店清单后 24h 内交付)

*注:层 1 API 有配额成本,免费层 200 次/日,超出部分按量计费需买家确认。*
