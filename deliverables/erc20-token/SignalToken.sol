// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title SignalToken — 标准 ERC-20(可铸造、可燃烧、含所有权)
 * @notice 完整实现 ERC-20 接口,附 SafeMath 时代之后的安全写法(0.8+ 内建溢出检查)
 */
interface IERC20 {
    function totalSupply() external view returns (uint256);
    function balanceOf(address account) external view returns (uint256);
    function transfer(address to, uint256 amount) external returns (bool);
    function allowance(address owner, address spender) external view returns (uint256);
    function approve(address spender, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
}

contract SignalToken is IERC20 {
    string public name = "Signal Token";
    string public symbol = "SGNL";
    uint8  public constant decimals = 18;

    address public owner;
    uint256 private _totalSupply;
    bool public mintingEnabled = true;
    uint256 public maxSupply = 1_000_000_000 ether; // 10 亿枚上限

    mapping(address => uint256) private _balances;
    mapping(address => mapping(address => uint256)) private _allowances;

    modifier onlyOwner() { require(msg.sender == owner, "not owner"); _; }

    constructor(uint256 initialSupply) {
        owner = msg.sender;
        _mint(msg.sender, initialSupply);
    }

    function totalSupply() external view returns (uint256) { return _totalSupply; }
    function balanceOf(address account) external view returns (uint256) { return _balances[account]; }
    function allowance(address o, address s) external view returns (uint256) { return _allowances[o][s]; }

    function transfer(address to, uint256 amount) external returns (bool) {
        _transfer(msg.sender, to, amount);
        return true;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        _allowances[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        uint256 a = _allowances[from][msg.sender];
        require(a >= amount, "insufficient allowance");
        if (a != type(uint256).max) _allowances[from][msg.sender] = a - amount;
        _transfer(from, to, amount);
        return true;
    }

    function mint(address to, uint256 amount) external onlyOwner {
        require(mintingEnabled, "minting disabled");
        require(_totalSupply + amount <= maxSupply, "max supply");
        _mint(to, amount);
    }

    function burn(uint256 amount) external {
        require(_balances[msg.sender] >= amount, "insufficient");
        _balances[msg.sender] -= amount;
        _totalSupply -= amount;
        emit Transfer(msg.sender, address(0), amount);
    }

    function disableMinting() external onlyOwner { mintingEnabled = false; }
    function transferOwnership(address next) external onlyOwner { require(next != address(0), "zero"); owner = next; }

    function _transfer(address from, address to, uint256 amount) internal {
        require(to != address(0), "zero address");
        require(_balances[from] >= amount, "insufficient balance");
        _balances[from] -= amount;
        _balances[to] += amount;
        emit Transfer(from, to, amount);
    }

    function _mint(address to, uint256 amount) internal {
        require(to != address(0), "zero address");
        _totalSupply += amount;
        _balances[to] += amount;
        emit Transfer(address(0), to, amount);
    }
}
