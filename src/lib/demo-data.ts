// ─── Demo data for the PSXL demo workspace ─────────────────────────────────────
// All numbers are realistic but fictitious. Real FIFO math is in lib/tax.ts.

export type TxAction = "BUY" | "SELL" | "DIV";
export type TxStatus = "posted" | "needs_review";

export interface Transaction {
  id: string;
  ticker: string;
  action: TxAction;
  quantity: number;
  price: number;
  fees: number;
  wht: number;
  trade_date: string;
  ref_id: string;
  confidence_score: number;
  status: TxStatus;
  broker: string;
  exchange: string;
  currency?: string;
  brokerAccountId?: string;
}

export const DEMO_TRANSACTIONS: Transaction[] = [
  {
    id: "t001",
    ticker: "OGDC",
    action: "BUY",
    quantity: 500,
    price: 98.5,
    fees: 1240,
    wht: 0,
    trade_date: "2026-06-15",
    ref_id: "PSX-7192-A",
    confidence_score: 0.97,
    status: "posted",
    broker: "Meridian Capital",
    exchange: "PSX",
  },
  {
    id: "t002",
    ticker: "HBL",
    action: "BUY",
    quantity: 200,
    price: 154.0,
    fees: 780,
    wht: 0,
    trade_date: "2026-06-18",
    ref_id: "PSX-7201-B",
    confidence_score: 0.91,
    status: "posted",
    broker: "Meridian Capital",
    exchange: "PSX",
  },
  {
    id: "t003",
    ticker: "SYS",
    action: "BUY",
    quantity: 50,
    price: 3840.0,
    fees: 4800,
    wht: 0,
    trade_date: "2026-06-20",
    ref_id: "PSX-DEMO-44120",
    confidence_score: 0.95,
    status: "posted",
    broker: "Meridian Capital",
    exchange: "PSX",
  },
  {
    id: "t004",
    ticker: "OGDC",
    action: "SELL",
    quantity: 300,
    price: 114.75,
    fees: 860,
    wht: 0,
    trade_date: "2026-07-02",
    ref_id: "PSX-7388-C",
    confidence_score: 0.93,
    status: "posted",
    broker: "Meridian Capital",
    exchange: "PSX",
  },
  {
    id: "t005",
    ticker: "MCB",
    action: "DIV",
    quantity: 1000,
    price: 4.5,
    fees: 0,
    wht: 450,
    trade_date: "2026-07-05",
    ref_id: "PSX-DIV-4921",
    confidence_score: 0.88,
    status: "posted",
    broker: "Meridian Capital",
    exchange: "PSX",
  },
  {
    id: "t006",
    ticker: "AVN",
    action: "BUY",
    quantity: 100,
    price: 1540.0,
    fees: 3850,
    wht: 0,
    trade_date: "2026-07-08",
    ref_id: "PSX-DEMO-44512",
    confidence_score: 0.82,
    status: "posted",
    broker: "Meridian Capital",
    exchange: "PSX",
  },
  {
    id: "t007",
    ticker: "PPL",
    action: "BUY",
    quantity: 800,
    price: 79.25,
    fees: 1596,
    wht: 0,
    trade_date: "2026-07-10",
    ref_id: "PSX-7401-D",
    confidence_score: 0.96,
    status: "posted",
    broker: "SouthPort Securities",
    exchange: "PSX",
  },
  {
    id: "t008",
    ticker: "TCS",
    action: "SELL",
    quantity: 30,
    price: 4120.0,
    fees: 3080,
    wht: 0,
    trade_date: "2026-07-15",
    ref_id: "PSX-DEMO-44891",
    confidence_score: 0.79,
    status: "needs_review",
    broker: "Meridian Capital",
    exchange: "PSX",
  },
  {
    id: "t009",
    ticker: "UBL",
    action: "BUY",
    quantity: 400,
    price: 188.0,
    fees: 1880,
    wht: 0,
    trade_date: "2026-07-18",
    ref_id: "PSX-7455-E",
    confidence_score: 0.94,
    status: "posted",
    broker: "SouthPort Securities",
    exchange: "PSX",
  },
  {
    id: "t010",
    ticker: "ENGRO",
    action: "SELL",
    quantity: 150,
    price: 264.5,
    fees: 990,
    wht: 0,
    trade_date: "2026-07-20",
    ref_id: "PSX-7472-F",
    confidence_score: 0.71,
    status: "needs_review",
    broker: "Meridian Capital",
    exchange: "PSX",
  },
  {
    id: "t011",
    ticker: "LUCK",
    action: "BUY",
    quantity: 100,
    price: 420.0,
    fees: 1050,
    wht: 0,
    trade_date: "2026-07-22",
    ref_id: "PSX-7501-G",
    confidence_score: 0.98,
    status: "posted",
    broker: "Meridian Capital",
    exchange: "PSX",
  },
  {
    id: "t012",
    ticker: "INFY",
    action: "DIV",
    quantity: 100,
    price: 18.0,
    fees: 0,
    wht: 270,
    trade_date: "2026-07-25",
    ref_id: "PSX-DEMO-DIV-9901",
    confidence_score: 0.89,
    status: "posted",
    broker: "Meridian Capital",
    exchange: "PSX",
  },,
  ...Array.from({ length: 120 }, (_, index): Transaction => {
    const universe = [
      ["HBL", 182.4], ["UBL", 294.8], ["MCB", 318.2], ["MEBL", 421.6],
      ["OGDC", 248.5], ["PPL", 171.3], ["POL", 612.7], ["MARI", 2180],
      ["PSO", 421.2], ["SNGP", 108.4], ["ENGRO", 312.8], ["EFERT", 198.6],
      ["FFC", 386.5], ["LUCK", 742.3], ["DGKC", 128.9], ["HUBC", 162.4],
      ["SYS", 1245], ["TRG", 72.8], ["AVN", 61.5], ["INDU", 2145],
      ["HCAR", 286.4], ["GLAXO", 352.7], ["BAFL", 92.4], ["KEL", 5.9],
    ] as const;
    const [ticker, basePrice] = universe[index % universe.length]!;
    const action: TxAction = index % 13 === 0 ? "DIV" : index % 4 === 0 ? "SELL" : "BUY";
    const quantity = 50 + ((index * 37) % 950);
    const price = Number((basePrice * (1 + (((index * 13) % 17) - 8) / 100)).toFixed(2));
    const day = index % 12 === 11 ? 1 + ((index * 7) % 8) : 1 + ((index * 7) % 27);
    const tradeDate = new Date(Date.UTC(2026, index % 12, day)).toISOString().slice(0, 10);
    return {
      id: "t" + String(index + 13).padStart(3, "0"),
      ticker, action, quantity, price,
      fees: action === "DIV" ? 0 : Math.round(quantity * price * 0.001),
      wht: action === "DIV" ? Math.round(quantity * price * 0.1) : 0,
      trade_date: tradeDate,
      ref_id: "PSX-DEMO-" + String(7600 + index),
      confidence_score: Number((0.72 + ((index * 7) % 27) / 100).toFixed(2)),
      status: index % 17 === 0 ? "needs_review" : "posted",
      broker: ["Meridian Capital", "SouthPort Securities", "Crescent Securities"][index % 3]!,
      exchange: "PSX", currency: "PKR",
      brokerAccountId: ["demo-broker-1", "demo-broker-2", "demo-broker-3"][index % 3]!,
    };
  })
].sort((a, b) => b.trade_date.localeCompare(a.trade_date));

export const DEMO_RECONCILIATION_FLAGS = [
  {
    id: "f001",
    flag_type: "Fee Surcharge",
    severity: "warn" as const,
    ticker: "OGDC",
    ref_id: "PSX-7388-C",
    expected: 688,
    actual: 860,
    description: "Broker fee exceeds standard SECP tariff by PKR 172",
    suggested_resolution: "Request broker fee memo or reclassify as premium service charge",
  },
  {
    id: "f002",
    flag_type: "WHT Mismatch",
    severity: "bad" as const,
    ticker: "MCB",
    ref_id: "PSX-DIV-4921",
    expected: 562.5,
    actual: 450,
    description: "WHT withheld at 10% (Filer) but account is registered as Non-Filer (12.5%)",
    suggested_resolution: "Contact MCB investor relations to recalculate correct WHT deduction",
  },
  {
    id: "f003",
    flag_type: "Low Confidence",
    severity: "warn" as const,
    ticker: "ENGRO",
    ref_id: "PSX-7472-F",
    expected: 0.85,
    actual: 0.71,
    description: "Extraction confidence below 0.75 threshold — manual review required",
    suggested_resolution: "Upload clearer document scan or enter fields manually",
  },,
  ...Array.from({ length: 9 }, (_, index) => ({
    id: "f" + String(index + 4).padStart(3, "0"),
    flag_type: ["Quantity Difference", "Unmatched Dividend", "Price Variance", "Missing Fee Memo", "Duplicate Reference"][index % 5]!,
    severity: (index % 4 === 0 ? "bad" : "warn") as "bad" | "warn",
    ticker: ["HBL", "OGDC", "MEBL", "FFC", "SYS", "LUCK", "PPL", "UBL", "ENGRO"][index]!,
    ref_id: "PSX-DEMO-EX-" + String(index + 1).padStart(3, "0"),
    expected: 1000 + index * 175, actual: 1085 + index * 175,
    description: "Sample reconciliation exception generated for the read-only PSXL demo.",
    suggested_resolution: "Review the source statement and confirm the correct ledger value.",
  }))
].sort((a, b) => b.id.localeCompare(a.id));

export const DEMO_AUDIT_LOG = [
  {
    id: "al001",
    timestamp: "2025-08-25T14:32:11Z",
    actor: "PSXL Agent",
    action: "parse_document",
    entity_type: "document",
    entity_id: "doc-012",
    prev_hash: "0x33c09e17b4a1",
    hash: "0x9f2ac41db8e2",
  },
  {
    id: "al002",
    timestamp: "2025-08-25T14:32:15Z",
    actor: "demo@psxl.live",
    action: "post_to_ledger",
    entity_type: "transaction",
    entity_id: "t012",
    prev_hash: "0x9f2ac41db8e2",
    hash: "0x71be08aa3f10",
  },
  {
    id: "al003",
    timestamp: "2025-08-22T09:11:04Z",
    actor: "PSXL Agent",
    action: "flag_discrepancy",
    entity_type: "reconciliation_flag",
    entity_id: "f002",
    prev_hash: "0xa1c903de7721",
    hash: "0x33c09e17b4a1",
  },
  {
    id: "al004",
    timestamp: "2025-08-20T18:45:22Z",
    actor: "demo@psxl.live",
    action: "compute_tax",
    entity_type: "tax_computation",
    entity_id: "tc001",
    prev_hash: "0x84ef12ab9c4d",
    hash: "0xa1c903de7721",
  },
  {
    id: "al005",
    timestamp: "2025-08-18T11:30:00Z",
    actor: "demo@psxl.live",
    action: "post_to_ledger",
    entity_type: "transaction",
    entity_id: "t009",
    prev_hash: "0x6b2d889fa012",
    hash: "0x84ef12ab9c4d",
  },,
  ...Array.from({ length: 35 }, (_, index) => ({
    id: "al" + String(index + 6).padStart(3, "0"),
    timestamp: new Date(Date.UTC(2026, 11, 8, 14, index)).toISOString(),
    actor: index % 3 === 0 ? "PSXL Agent" : "Demo Analyst",
    action: ["reconcile_statement", "post_to_ledger", "review_exception", "compute_tax", "import_statement"][index % 5]!,
    entity_type: index % 4 === 0 ? "reconciliation_flag" : "transaction",
    entity_id: index % 4 === 0 ? "f" + String(index + 1).padStart(3, "0") : "t" + String((index % 120) + 1).padStart(3, "0"),
    prev_hash: "0x" + (0x100000000000 + index * 7919).toString(16),
    hash: "0x" + (0x200000000000 + index * 104729).toString(16),
  }))
].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
