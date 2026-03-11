export const IERC20_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address,address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
  "function transfer(address,uint256) returns (bool)",
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)",
  "function name() view returns (string)",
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
  "function owner() view returns (address)",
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
  "function give(uint256,address) external",
];

export const ISPOTTER_ABI = [
  "function par() view returns (uint256)",
  "function ilks(bytes32) view returns (address pip, uint256 mat)",
];

export const IVAT_ABI = [
  "function Line() view returns (uint256)",
  "function dai(address) view returns (uint256)",
  "function ilks(bytes32) view returns (uint256 Art, uint256 rate, uint256 spot, uint256 line, uint256 dust)",
  "function urns(bytes32, address) view returns (uint256 ink, uint256 art)",
];

export const IMORPHO_ABI = [
  "function supplyCollateral((address,address,address,address,uint256) marketParams,uint256 assets,address onBehalf,bytes data) external",
  "function position(bytes32 id, address user) view returns (uint256 supplyShares, uint256 borrowShares, uint256 collateral)",
  "function market(bytes32 id) view returns (uint128 totalSupplyAssets, uint128 totalSupplyShares, uint128 totalBorrowAssets, uint128 totalBorrowShares, uint128 lastUpdate, uint128 fee)",
];

export const IMORPHO_ORACLE_ABI = [
  "function price() view returns (uint256)",
];

export const ICOMET_ABI = [
  "function supplyTo(address dst, address asset, uint256 amount) external",
  "function userBasic(address account) view returns (int104 principal, uint64 lastAccrualTime)",
  "function userCollateral(address account, address asset) view returns (uint128 balance, uint128 lastInternalBalance)",
  "function isLiquidatable(address account) view returns (bool)",
  "function getAssetInfoBySymbol(string calldata symbol) view returns (address asset, address priceFeed, uint64 scale, uint64 borrowCollateralFactor, uint64 liquidateCollateralFactor, uint64 reserveFactor, uint256 supplyCap)",
  "function getPrice(address priceFeed) view returns (uint256)",
  "function baseTokenPriceFeed() view returns (address)",
];
