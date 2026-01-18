# Active vaults now
WITH urn_state AS (
  SELECT
    rtrim(from_utf8(i), chr(0)) AS ilk,
    u AS urn,
    SUM(dart) AS art
  FROM maker_ethereum.VAT_call_frob
  WHERE call_success = true
  GROUP BY 1, 2
)
SELECT
  COUNT(*) AS active_vaults_now
FROM urn_state
WHERE art > 0;

6040

# Average Excess collateral by ilks
WITH urn_state AS (
  SELECT
    rtrim(from_utf8(i), chr(0)) AS ilk,
    u AS urn,
    SUM(dink) AS ink,
    SUM(dart) AS art
  FROM maker_ethereum.VAT_call_frob
  WHERE call_success = true
  GROUP BY 1, 2
)

SELECT
  ilk,
  COUNT(*)                AS active_vaults,
  AVG(ink)                AS avg_collateral_units,
  SUM(ink)                AS total_collateral_units
FROM urn_state
WHERE art > 0
GROUP BY 1
ORDER BY total_collateral_units DESC;


| ilk | active_vaults | avg_collateral_units | total_collateral_units |
| --- | --- | --- | --- |
| ETH-A | 3888 | 210588867038592470000 | 818769515046047752566296 |
| ETH-C | 384 | 1.0669024152996702e+21 | 409690527475073602474452 |
| WBTC-A | 322 | 10268333671238597000 | 3306403442138827519349 |
| USDC-A | 252 | 9.011162946285647e+23 | 227081306246398278770741147 |
| BAT-A | 224 | 1.1055791172137702e+23 | 24764972225588453906333743 |
| ETH-B | 151 | 407333868552855000000 | 61507414151481099995937 |
| LINK-A | 116 | 1.5873828940637207e+22 | 1841364157113915976788140 |
| WSTETH-A | 90 | 327957905485047200000 | 29516211493654238962384 |
| UNI-A | 64 | 1.0454280892970078e+22 | 669073977150085133160920 |
| WSTETH-B | 49 | 3.0976379335613633e+21 | 151784258744506820271454 |


-- ETH-A/B/C and WBTC-A: collateral + debt + ratios (with proper decimals + casting)
-- ETH-A/B/C and WBTC-A: collateral + debt (all scaled to millions)
-- ETH-A/B/C, WBTC-A, USDC-A: collateral + debt (all scaled to millions)
WITH urn_state AS (
  SELECT
    rtrim(from_utf8(i), chr(0)) AS ilk,
    u AS urn,
    SUM(dink) AS ink_raw,
    SUM(dart) AS art_raw
  FROM maker_ethereum.VAT_call_frob
  WHERE call_success = true
  GROUP BY 1, 2
),

filtered AS (
  SELECT *
  FROM urn_state
  WHERE art_raw > 0
    AND ilk IN ('ETH-A', 'ETH-B', 'ETH-C', 'WBTC-A', 'USDC-A')
),

per_urn_scaled AS (
  SELECT
    ilk,
    urn,

    -- collateral in native token units (Maker-normalized)
    CASE
      WHEN ilk IN ('ETH-A', 'ETH-B', 'ETH-C') THEN CAST(ink_raw AS DOUBLE) / 1e18
      WHEN ilk = 'WBTC-A' THEN CAST(ink_raw AS DOUBLE) / 1e18   -- Maker-normalized
      WHEN ilk = 'USDC-A' THEN CAST(ink_raw AS DOUBLE) / 1e18
    END AS collateral_tokens,

    -- debt in DAI
    CAST(art_raw AS DOUBLE) / 1e18 AS debt_dai,

    -- fixed USD prices
    CASE
      WHEN ilk IN ('ETH-A', 'ETH-B', 'ETH-C') THEN 3200.0
      WHEN ilk = 'WBTC-A' THEN 95000.0
      WHEN ilk = 'USDC-A' THEN 1.0
    END AS px_usd
  FROM filtered
)

SELECT
  ilk,
  COUNT(*) AS active_vaults,

  -- collateral (native tokens, MM)
  SUM(collateral_tokens) / 1e6 AS total_collateral_tokens_mm,

  -- debt (DAI, MM)
  SUM(debt_dai) / 1e6 AS total_debt_dai_mm,

  -- collateral USD (MM)
  SUM(collateral_tokens * px_usd) / 1e6 AS total_collateral_usd_mm,

  -- collateral ratio (x)
  SUM(collateral_tokens * px_usd) / NULLIF(SUM(debt_dai), 0)
    AS collateral_ratio_usd

FROM per_urn_scaled
GROUP BY 1
ORDER BY total_collateral_usd_mm DESC;



| ilk | active_vaults | total_collateral_tokens_mm | total_debt_dai_mm | total_collateral_usd_mm | collateral_ratio_usd |
| --- | --- | --- | --- | --- | --- |
| ETH-A | 3888 | 0.818769515046048 | 468.565255790685 | 2620.0624481473533 | 5.591670350645404 |
| ETH-C | 384 | 0.4096905274750737 | 298.0716820249181 | 1311.0096879202376 | 4.398303384655776 |
| WBTC-A | 322 | 0.0033064034421388263 | 78.97508575690534 | 314.10832700318866 | 3.9773090968213856 |
| USDC-A | 252 | 227.08130624639824 | 219.86648699266792 | 227.08130624639824 | 1.0328145473756123 |
| ETH-B | 151 | 0.06150741415148111 | 89.79732083039677 | 196.82372528473954 | 2.1918663437240755 |

# Collateral top-up frequency

SELECT
  -- top-ups (collateral added)
  SUM(CASE WHEN dink > 0 AND dart = 0 THEN 1 ELSE 0 END) AS topup_events_90d,
  COUNT(DISTINCT CASE WHEN dink > 0 AND dart = 0 THEN u END) AS vaults_topped_up_90d,

  -- top-downs (collateral removed)
  SUM(CASE WHEN dink < 0 AND dart = 0 THEN 1 ELSE 0 END) AS topdown_events_90d,
  COUNT(DISTINCT CASE WHEN dink < 0 AND dart = 0 THEN u END) AS vaults_topped_down_90d,

  -- daily rates
  SUM(CASE WHEN dink > 0 AND dart = 0 THEN 1 ELSE 0 END) / 90.0 AS topups_per_day,
  SUM(CASE WHEN dink < 0 AND dart = 0 THEN 1 ELSE 0 END) / 90.0 AS topdowns_per_day

FROM maker_ethereum.VAT_call_frob
WHERE call_success = true
  AND call_block_time >= now() - interval '90' day;


| topup_events_90d | vaults_topped_up_90d | topdown_events_90d | vaults_topped_down_90d | topups_per_day | topdowns_per_day |
| --- | --- | --- | --- | --- | --- |
| 4925 | 1926 | 2030 | 1307 | 54.7 | 22.6 |

