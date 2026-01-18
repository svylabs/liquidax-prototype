export const IERC20_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address,address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
  "function transfer(address,uint256) returns (bool)",
  "function decimals() view returns (uint8)",
  "event Transfer(address indexed from, address indexed to, uint256 value)"
];

export const IWETH_ABI = [
  ...IERC20_ABI,
  "function deposit() payable",
  "function withdraw(uint256)",
];

// Aave v3 Pool (minimal)
export const IAAVE_POOL_ABI = [
  "function supply(address asset,uint256 amount,address onBehalfOf,uint16 referralCode)",
  "function borrow(address asset,uint256 amount,uint256 interestRateMode,uint16 referralCode,address onBehalfOf)",
  "function repay(address asset,uint256 amount,uint256 interestRateMode,address onBehalfOf) returns (uint256)",
  "function getUserAccountData(address user) view returns (uint256 totalCollateralBase,uint256 totalDebtBase,uint256 availableBorrowsBase,uint256 currentLiquidationThreshold,uint256 ltv,uint256 healthFactor)",
];

// Maker: ProxyRegistry + DSProxy + ProxyActions (minimal, common signatures)
export const IPROXY_REGISTRY_ABI = [
  "function proxies(address) view returns (address)",
  "function build() returns (address)",
];

export const IDS_PROXY_ABI = [
  "function execute(address _target, bytes _data) payable returns (bytes32)",
];

// Maker “Proxy Actions” commonly used with DSProxy
// NOTE: Maker has multiple ProxyActions flavors; if a signature mismatch occurs, adjust these.
export const IPROXY_ACTIONS_ABI = [
  "function open(address manager, bytes32 ilk, address usr) returns (uint256 cdp)",
  "function lockETHAndDraw(address manager,address jug,address ethJoin,address daiJoin,uint256 cdp,uint256 wadD) payable",
  "function openLockETHAndDraw(address manager,address jug,address ethJoin,address daiJoin,bytes32 ilk,uint256 wadD) payable returns (uint256 cdp)",
  // wipe DAI and free ETH (optional helper for cleanup)
  "function wipeAllAndFreeETH(address manager,address ethJoin,address daiJoin,uint256 cdp,uint256 wadC) payable",
  "function give(address manager, uint256 cdp, address dst)",
  "function lockETH(address manager, address ethJoin, uint256 cdp) payable",
  "function draw(address manager, address jug, address daiJoin, uint256 cdp, uint256 wadD)",
];


export const ICDP_MANAGER_ABI = [
  "event NewCdp(address indexed usr, address indexed own, uint256 indexed cdp)",
  "function ilks(uint256) view returns (bytes32)",
  "function urns(uint256) view returns (address)",
  "function owns(uint256) view returns (address)",
  "function cdpi() view returns (uint256)",
];

export const ISPOTTER_ABI = [
  "function par() view returns (uint256)",
  "function ilks(bytes32) view returns (address pip, uint256 mat)",
];

export const IVAT_ABI = [
  "function ilks(bytes32) view returns (uint256 Art, uint256 rate, uint256 spot, uint256 line, uint256 dust)",
  "function urns(bytes32, address) view returns (uint256 ink, uint256 art)",
];
