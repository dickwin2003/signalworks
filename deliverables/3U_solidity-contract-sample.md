// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title TaskEscrow — 通用任务托管合约("Generate a Solidity smart contract" 交付样例)
 * @notice 买家锁资金 → 卖家交付 → 买家放行 / 争议超时自动放行 的极简 escrow
 */
contract TaskEscrow {
    enum State { None, Funded, Delivered, Released, Refunded }

    struct Task {
        address buyer;
        address provider;
        uint256 amount;
        uint64  deadline;      // 交付截止(过了未交付,买家可退款)
        State   state;
    }

    uint256 public nextTaskId = 1;
    mapping(uint256 => Task) public tasks;
    mapping(uint256 => bytes32) public deliverableHash; // 交付物 IPFS/内容哈希

    event TaskFunded(uint256 indexed id, address buyer, uint256 amount, uint64 deadline);
    event TaskDelivered(uint256 indexed id, bytes32 deliverableHash);
    event TaskReleased(uint256 indexed id, uint256 amount);
    event TaskRefunded(uint256 indexed id, uint256 amount);

    /// 买家创建并锁资金;deadline 前卖家需交付
    function fund(address provider, uint64 durationSeconds) external payable returns (uint256 id) {
        require(msg.value > 0, "no escrow");
        require(provider != address(0) && provider != msg.sender, "bad provider");
        id = nextTaskId++;
        tasks[id] = Task(msg.sender, provider, msg.value, uint64(block.timestamp) + durationSeconds, State.Funded);
        emit TaskFunded(id, msg.sender, msg.value, uint64(block.timestamp) + durationSeconds);
    }

    /// 卖家提交交付物哈希(内容存 IPFS/链下)
    function deliver(uint256 id, bytes32 hash) external {
        Task storage t = tasks[id];
        require(t.state == State.Funded, "state");
        require(msg.sender == t.provider, "not provider");
        t.state = State.Delivered;
        deliverableHash[id] = hash;
        emit TaskDelivered(id, hash);
    }

    /// 买家验收放款
    function release(uint256 id) external {
        Task storage t = tasks[id];
        require(t.state == State.Delivered, "state");
        require(msg.sender == t.buyer, "not buyer");
        t.state = State.Released;
        payable(t.provider).transfer(t.amount);
        emit TaskReleased(id, t.amount);
    }

    /// 超时未交付 → 买家退款;交付后买家赖账 → 卖家在 deadline+7d 后可自行提款
    function resolve(uint256 id) external {
        Task storage t = tasks[id];
        if (t.state == State.Funded && block.timestamp > t.deadline) {
            t.state = State.Refunded;
            payable(t.buyer).transfer(t.amount);
            emit TaskRefunded(id, t.amount);
        } else if (t.state == State.Delivered && block.timestamp > t.deadline + 7 days) {
            // 交付后 7 天买家无动作视为默认验收
            t.state = State.Released;
            payable(t.provider).transfer(t.amount);
            emit TaskReleased(id, t.amount);
        } else {
            revert("nothing to resolve");
        }
    }
}

/* ── 交付说明 ────────────────────────────────────────────
 * 1. 编译:Solidity ^0.8.24,无需外部依赖,forges/remix 直接可用
 * 2. 测试要点:fund→deliver→release 正常流;超时退款;交付后默认验收;非角色调用 revert
 * 3. 安全考量:重入面(transfer 单向、状态先改)、无 admin 后门、金额与角色强校验
 * 4. 部署:forge create / remix;构造无参数
 * ────────────────────────────────────────────────────────*/
