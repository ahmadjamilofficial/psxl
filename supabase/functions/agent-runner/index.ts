// ─── Wab Agent Runner — Supabase Edge Function ────────────────────────────
// Deno runtime. Dequeues one job, runs it, handles retries and invariant checks.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { computeTax } from "../../src/lib/tax.ts";
import { suggestHarvesting } from "../../src/lib/tax.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
// Supabase injects the named secret-key map into hosted Edge Functions.
// This avoids requiring the project owner to copy a service-role key into GitHub or Vercel.
const SUPABASE_SECRET = (() => {
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (raw) {
    try {
      const keys = JSON.parse(raw) as Record<string, string>;
      if (keys.default) return keys.default;
      const first = Object.values(keys).find((value) => typeof value === "string" && value.length > 0);
      if (first) return first;
    } catch {
      console.error("[agent-runner] SUPABASE_SECRET_KEYS is not valid JSON.");
    }
  }
  return Deno.env.get("SUPABASE_SECRET_KEY") ?? "";
})();
const OPENROUTER_KEY = Deno.env.get("OPENROUTER_API_KEY") ?? "";
const OPENROUTER_MODEL_FALLBACK = Deno.env.get("OPENROUTER_MODEL") ?? "openrouter/free";
const OPENROUTER_ENDPOINT_FALLBACK = "https://openrouter.ai/api/v1/chat/completions";
const PSXL_AUTOPILOT_SECRET = Deno.env.get("PSXL_AUTOPILOT_SECRET") ?? "";

const db = createClient(SUPABASE_URL, SUPABASE_SECRET, {
  auth: { persistSession: false, autoRefreshToken: false },
});

type OpenRouterSettings = { model: string; endpoint: string; enabled: boolean };
let openRouterSettingsCache: OpenRouterSettings | null = null;

async function getOpenRouterSettings(): Promise<OpenRouterSettings> {
  if (openRouterSettingsCache) return openRouterSettingsCache;
  const { data, error } = await db
    .from("psxl_ai_configuration")
    .select("model,api_endpoint,enabled")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw new Error(`PSXL AI configuration could not be loaded: ${error.message}`);
  openRouterSettingsCache = {
    model: data?.model || OPENROUTER_MODEL_FALLBACK,
    endpoint: data?.api_endpoint || OPENROUTER_ENDPOINT_FALLBACK,
    enabled: data?.enabled ?? true,
  };
  return openRouterSettingsCache;
}

// ── Extraction JSON schema for structured outputs ─────────────────────────────
const EXTRACTION_SCHEMA = {
  type: "object",
  properties: {
    transaction_date: { type: ["string", "null"] },
    ticker: { type: ["string", "null"] },
    action: { type: ["string", "null"], enum: ["BUY", "SELL", "DIV", null] },
    quantity: { type: ["number", "null"] },
    price: { type: ["number", "null"] },
    fees: { type: ["number", "null"] },
    wht: { type: ["number", "null"] },
    ref_id: { type: ["string", "null"] },
    broker: { type: ["string", "null"] },
    exchange: { type: ["string", "null"] },
    field_confidences: { type: "object" },
  },
  required: ["field_confidences"],
};

// ── Call OpenRouter with JSON schema enforcement ──────────────────────────────
async function callLLM(
  systemPrompt: string,
  userContent: string | Array<Record<string, unknown>>,
  schema?: Record<string, unknown>,
): Promise<unknown> {
  if (!OPENROUTER_KEY) throw new Error("OPENROUTER_API_KEY is not configured as a server-side Edge Function secret.");
  const settings = await getOpenRouterSettings();
  if (!settings.enabled) throw new Error("PSXL AI operations are disabled in psxl_ai_configuration.");

  const body: Record<string, unknown> = {
    model: settings.model,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userContent },
    ],
    temperature: 0.1,
    max_tokens: 1024,
  };

  if (schema) {
    body["response_format"] = {
      type: "json_schema",
      json_schema: { name: "extraction", strict: true, schema },
    };
  }

  const res = await fetch(settings.endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENROUTER_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://psxl.live",
      "X-Title": "PSXL",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const txt = await res.text().catch(() => res.statusText);
    throw new Error(`OpenRouter ${res.status}: ${txt}`);
  }

  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const raw = data.choices?.[0]?.message?.content ?? "{}";

  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

// ── Deterministic CSV row extractor (no LLM) ──────────────────────────────────
function extractCSVRows(csv: string): Array<Record<string, string>> {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < csv.length; i++) {
    const ch = csv[i]!;
    if (quoted && ch === '"' && csv[i + 1] === '"') {
      cell += '"';
      i++;
    } else if (ch === '"') quoted = !quoted;
    else if (ch === "," && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && csv[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  row.push(cell.trim());
  if (row.some((value) => value !== "")) rows.push(row);
  if (rows.length < 2) return [];
  const delimiter = rows[0]!.filter((value) => value.includes("\t")).length > 0 ? "\t" : ",";
  // TSV is passed through the same parser by converting its delimiter before tokenizing.
  if (delimiter === "\t") return extractCSVRows(csv.replace(/\t/g, ","));
  const headers = rows[0]!.map((h) =>
    h
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, ""),
  );
  return rows
    .slice(1)
    .map((values) => Object.fromEntries(headers.map((header, i) => [header, values[i] ?? ""])));
}

function normalizeTradeDate(input: string): string {
  const value = input.trim();
  let year = 0;
  let month = 0;
  let day = 0;
  let match = value.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (match) {
    year = Number(match[1]);
    month = Number(match[2]);
    day = Number(match[3]);
  } else {
    match = value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (!match) return "";
    const first = Number(match[1]);
    const second = Number(match[2]);
    // An ambiguous 04/05/2026 needs review rather than a guessed date.
    if (first <= 12 && second <= 12) return "";
    if (first > 12) {
      day = first;
      month = second;
    } else {
      month = first;
      day = second;
    }
    year = Number(match[3]);
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  )
    return "";
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

// ── Invariant checks (plain code) ─────────────────────────────────────────────
async function checkInvariants(orgId: string, runId: string): Promise<string[]> {
  const failures: string[] = [];

  const { data: txs } = await db
    .from("transactions")
    .select("id, ticker, action, quantity")
    .eq("org_id", orgId)
    .filter("source->>'agent_run_id'", "eq", runId);

  for (const tx of txs ?? []) {
    if (Number(tx.quantity) <= 0) failures.push(`quantity<=0 on ${tx.id}`);
  }

  // Inventory check
  const { data: all } = await db
    .from("transactions")
    .select("ticker, action, quantity")
    .eq("org_id", orgId)
    .order("trade_date");

  const inv: Record<string, number> = {};
  for (const tx of all ?? []) {
    inv[tx.ticker as string] =
      (inv[tx.ticker as string] ?? 0) +
      (tx.action === "BUY" ? Number(tx.quantity) : tx.action === "SELL" ? -Number(tx.quantity) : 0);
  }
  for (const [ticker, net] of Object.entries(inv)) {
    if (net < -0.0001) failures.push(`oversell: ${ticker} net=${net}`);
  }

  return failures;
}

// ── Loop-prevention: did the agent cause this source change? ──────────────────
async function wasAgentWrite(orgId: string, sourceHash: string): Promise<boolean> {
  // Check if any recently completed job for this org produced a transaction
  // whose source.agent_run_id is known — if the hash matches, skip.
  const { data: recent } = await db
    .from("agent_jobs")
    .select("run_id, result_summary")
    .eq("org_id", orgId)
    .eq("status", "done")
    .gte("updated_at", new Date(Date.now() - 5 * 60 * 1000).toISOString())
    .limit(10);

  for (const job of recent ?? []) {
    const summary = job.result_summary as Record<string, unknown> | null;
    if (summary?.["output_hash"] === sourceHash) return true;
  }
  return false;
}

// ── Post a notification ───────────────────────────────────────────────────────
async function notify(
  orgId: string,
  type: string,
  title: string,
  message: string,
  severity: "info" | "success" | "warning" | "error" = "info",
  link?: string,
): Promise<void> {
  // Get first owner user_id for this org
  const { data: profile } = await db
    .from("profiles")
    .select("user_id")
    .eq("org_id", orgId)
    .eq("role", "owner")
    .maybeSingle();

  if (!profile) return;

  await db.from("notifications").insert({
    org_id: orgId,
    user_id: profile.user_id,
    type,
    title,
    message,
    severity,
    link: link ?? null,
  } as never);
}

// ── Handle: nightly reconciliation ────────────────────────────────────────────
async function handleNightlyReconcile(
  orgId: string,
  runId: string,
): Promise<Record<string, unknown>> {
  const { data: txs } = await db
    .from("transactions")
    .select(
      "id, ticker, action, quantity, price, fees, wht, trade_date, ref_id, broker, exchange, status",
    )
    .eq("org_id", orgId)
    .order("trade_date");

  if (!txs?.length) return { processed: 0, flags: 0 };

  // Detect duplicates: same (ticker, trade_date, quantity, price, action)
  const seen = new Map<string, string>();
  let flagCount = 0;

  for (const tx of txs) {
    const key = `${tx.ticker}|${tx.trade_date}|${tx.quantity}|${tx.price}|${tx.action}`;
    if (seen.has(key)) {
      // Flag the duplicate
      const { error } = await db.from("reconciliation_flags").insert({
        org_id: orgId,
        flag_type: "Duplicate Entry",
        severity: "warn",
        ticker: tx.ticker,
        ref_id: tx.ref_id ?? "",
        expected: { ref_id: seen.get(key) } as never,
        actual: { ref_id: tx.id } as never,
        description: `Duplicate transaction detected: ${tx.ticker} ${tx.action} ${tx.quantity} @ ${tx.price} on ${tx.trade_date}`,
        suggested_resolution: "Review and remove one of the duplicate entries.",
        status: "open",
      } as never);

      if (!error) flagCount++;
    } else {
      seen.set(key, tx.id);
    }
  }

  // Mark unreconciled rows that are missing key fields
  const missingRef = txs.filter((t) => !t.ref_id || t.ref_id === "");
  for (const tx of missingRef) {
    await db
      .from("transactions")
      .update({ status: "needs_review" } as never)
      .eq("id", tx.id);
  }

  await notify(
    orgId,
    "reconciliation_complete",
    "Nightly reconciliation done",
    `Processed ${txs.length} transactions, found ${flagCount} flag(s).`,
    flagCount > 0 ? "warning" : "success",
    "/app/reconciliation",
  );

  return { processed: txs.length, flags: flagCount };
}

// ── Handle: monthly tax run ───────────────────────────────────────────────────
async function handleMonthlyTaxRun(orgId: string): Promise<Record<string, unknown>> {
  const { data: txRows } = await db
    .from("transactions")
    .select(
      "id,ticker,action,quantity,price,fees,wht,trade_date,ref_id,confidence_score,status,broker,exchange",
    )
    .eq("org_id", orgId);

  const { data: org } = await db
    .from("organizations")
    .select("jurisdiction_default")
    .eq("id", orgId)
    .maybeSingle();

  const jurisdiction = (org?.jurisdiction_default ?? "PSX") as "PSX" | "NSE";
  const taxYear = String(new Date().getFullYear());
  const txs = (txRows ?? []).map((r) => ({
    id: r.id,
    ticker: r.ticker,
    action: r.action as "BUY" | "SELL" | "DIV",
    quantity: Number(r.quantity),
    price: Number(r.price),
    fees: Number(r.fees ?? 0),
    wht: Number(r.wht ?? 0),
    trade_date: r.trade_date,
    ref_id: r.ref_id,
    confidence_score: Number(r.confidence_score ?? 1),
    status: r.status as "posted" | "needs_review",
    broker: r.broker,
    exchange: (r.exchange === "NSE" ? "NSE" : "PSX") as "PSX" | "NSE",
  }));

  const tax = computeTax(txs, { jurisdiction, filerStatus: "Filer", taxYear });

  await db.from("tax_computations").insert({
    org_id: orgId,
    tax_year: taxYear,
    jurisdiction,
    filer_status: "Filer",
    short_term_gain: tax.shortTermGain,
    long_term_gain: tax.longTermGain,
    dividend_wht: tax.dividendWHT,
    estimated_tax_due: tax.estimatedTaxDue,
    breakdown: { lots: tax.lots.slice(0, 50) } as never,
  } as never);

  // Harvesting suggestions
  const suggestions = suggestHarvesting(txs, tax.totalGain);
  for (const s of suggestions.slice(0, 10)) {
    await db
      .from("tax_loss_harvest_suggestions")
      .insert({
        org_id: orgId,
        position_ticker: s.ticker,
        exchange: s.exchange,
        unrealized_loss: s.unrealizedLoss,
        potential_offset: s.potentialOffset,
        holding_days: s.holdingDays,
        rationale: s.rationale,
        status: "pending",
      } as never)
      .then(
        () => undefined,
        () => undefined,
      );
  }

  await notify(
    orgId,
    "tax_run_complete",
    "Monthly tax computation complete",
    `Est. tax due: ${jurisdiction === "PSX" ? "PKR" : "INR"} ${tax.estimatedTaxDue.toLocaleString()}`,
    "info",
    "/app/tax",
  );

  return { tax_year: taxYear, estimated_tax_due: tax.estimatedTaxDue, lots: tax.lots.length };
}

// ── Handle: document/CSV ingestion ───────────────────────────────────────────
async function handleIngestion(
  orgId: string,
  runId: string,
  payload: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const documentId = typeof payload["document_id"] === "string" ? payload["document_id"] : null;
  const storagePath = typeof payload["storage_path"] === "string" ? payload["storage_path"] : null;
  const filename = typeof payload["filename"] === "string" ? payload["filename"] : "statement.csv";
  let csvContent = typeof payload["csv"] === "string" ? payload["csv"] : "";
  if (storagePath) {
    const { data: file, error } = await db.storage.from("documents").download(storagePath);
    if (error || !file)
      throw new Error(`Could not read uploaded document: ${error?.message ?? "empty file"}`);
    const ext = filename.split(".").pop()?.toLowerCase();
    if (ext === "xlsx" || ext === "xls") {
      const XLSX = await import("https://esm.sh/xlsx@0.18.5");
      const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
      csvContent = workbook.SheetNames.map((name) =>
        XLSX.utils.sheet_to_csv(workbook.Sheets[name]!),
      ).join("\n");
    } else if (ext === "csv" || ext === "txt" || ext === "tsv") {
      csvContent = await file.text();
    } else if (
      ext === "pdf" ||
      ext === "png" ||
      ext === "jpg" ||
      ext === "jpeg" ||
      ext === "webp"
    ) {
      const apiKey = Deno.env.get("OPENROUTER_API_KEY") ?? "";
      if (!apiKey)
        throw new Error("Document AI is not configured (OPENROUTER_API_KEY is missing).");
      if (file.size > 10 * 1024 * 1024)
        throw new Error("PDF and image extraction is limited to 10 MB per file.");
      const mimeType =
        ext === "pdf"
          ? "application/pdf"
          : ext === "png"
            ? "image/png"
            : ext === "webp"
              ? "image/webp"
              : "image/jpeg";
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = "";
      for (let offset = 0; offset < bytes.length; offset += 0x8000)
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
      const dataUrl = `data:${mimeType};base64,${btoa(binary)}`;
      const filePart =
        ext === "pdf"
          ? { type: "file", file: { filename, file_data: dataUrl } }
          : { type: "image_url", image_url: { url: dataUrl } };
      const parsed = (await callLLM(
        "Extract trade rows from this financial statement. Return only fields clearly supported by the source; never infer missing values. Output JSON with a transactions array; each item has ticker, action (BUY/SELL/DIV), quantity, price, fees, wht, trade_date (YYYY-MM-DD), ref_id, broker, exchange, and confidence_score (0 to 1 reflecting visible evidence). Use null for unavailable fields.",
        [{ type: "text", text: `Read ${filename} and extract all transaction rows.` }, filePart],
        {
          type: "object",
          properties: {
            transactions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  ticker: { type: ["string", "null"] },
                  action: { type: ["string", "null"] },
                  quantity: { type: ["number", "null"] },
                  price: { type: ["number", "null"] },
                  fees: { type: ["number", "null"] },
                  wht: { type: ["number", "null"] },
                  trade_date: { type: ["string", "null"] },
                  ref_id: { type: ["string", "null"] },
                  broker: { type: ["string", "null"] },
                  exchange: { type: ["string", "null"] },
                  confidence_score: { type: "number", minimum: 0, maximum: 1 },
                },
                required: [
                  "ticker",
                  "action",
                  "quantity",
                  "price",
                  "fees",
                  "wht",
                  "trade_date",
                  "ref_id",
                  "broker",
                  "exchange",
                  "confidence_score",
                ],
                additionalProperties: false,
              },
            },
          },
          required: ["transactions"],
          additionalProperties: false,
        },
      )) as { transactions?: Array<Record<string, unknown>> };
      const aiRows = (parsed.transactions ?? []).map((item) =>
        Object.fromEntries(
          Object.entries(item).map(([key, val]) => [key, val == null ? "" : String(val)]),
        ),
      );
      csvContent = [
        Object.keys(aiRows[0] ?? {}).join(","),
        ...aiRows.map((row) =>
          Object.values(row)
            .map((value) => `"${value.replace(/"/g, '""')}"`)
            .join(","),
        ),
      ].join("\n");
    } else {
      const message = `Automatic ledger import does not support ${ext ?? "this file type"}.`;
      if (documentId)
        await db
          .from("documents")
          .update({ status: "failed", extracted_data: { filename, error: message } as never })
          .eq("id", documentId)
          .eq("org_id", orgId);
      throw new Error(message);
    }
  }
  if (!csvContent) {
    const message = `No readable transaction content was extracted from ${filename}.`;
    if (documentId)
      await db
        .from("documents")
        .update({ status: "failed", extracted_data: { filename, error: message } as never })
        .eq("id", documentId)
        .eq("org_id", orgId);
    throw new Error(message);
  }

  const rows = extractCSVRows(csvContent);
  if (rows.length === 0) {
    const message = `No transaction rows could be extracted from ${filename}. Check that the file has a header row and supported transaction columns.`;
    if (documentId)
      await db
        .from("documents")
        .update({ status: "failed", extracted_data: { filename, error: message } as never })
        .eq("id", documentId)
        .eq("org_id", orgId);
    throw new Error(message);
  }
  let inserted = 0;
  let skipped = 0;
  const extracted: Array<Record<string, unknown>> = [];
  const aliases: Record<string, string[]> = {
    ticker: ["ticker", "symbol", "instrument", "security"],
    action: ["action", "type", "side", "trade_type"],
    quantity: ["quantity", "qty", "shares", "units"],
    price: ["price", "execution_price", "average_price"],
    trade_date: ["trade_date", "date", "transaction_date", "trade_time"],
    ref_id: ["ref_id", "reference", "reference_id", "order_id", "trade_id", "id"],
    confidence_score: ["confidence_score"],
    fees: ["fees", "commission", "brokerage", "charges"],
    wht: ["wht", "tax", "withholding", "withholding_tax"],
    broker: ["broker", "broker_name"],
    exchange: ["exchange", "market"],
  };
  const value = (row: Record<string, string>, key: string) =>
    aliases[key]!.map((name) => row[name])
      .find((v) => v?.trim())
      ?.trim() ?? "";
  for (const row of rows) {
    const ticker = value(row, "ticker").toUpperCase();
    const rawAction = value(row, "action").toUpperCase();
    const action =
      (
        { PURCHASE: "BUY", BOUGHT: "BUY", SALE: "SELL", SOLD: "SELL", DIVIDEND: "DIV" } as Record<
          string,
          string
        >
      )[rawAction] ?? rawAction;
    const quantity = Number(value(row, "quantity").replace(/,/g, ""));
    const price = Number(value(row, "price").replace(/,/g, ""));
    const rawDate = value(row, "trade_date");
    const trade_date = normalizeTradeDate(rawDate);
    const ref_id = value(row, "ref_id");
    const rawConfidence = value(row, "confidence_score");
    const confidence = rawConfidence === "" ? 0.95 : Number(rawConfidence);
    const valid =
      !!ticker &&
      ["BUY", "SELL", "DIV"].includes(action) &&
      Number.isFinite(quantity) &&
      quantity > 0 &&
      Number.isFinite(price) &&
      price > 0 &&
      !!trade_date;
    if (!valid) {
      skipped++;
      extracted.push({
        source: row,
        status: "needs_review",
        reason: "Missing or invalid ticker, action, positive quantity/price, or ISO trade date",
      });
      continue;
    }
    const fees = Number(value(row, "fees").replace(/,/g, "")) || 0;
    const wht = Number(value(row, "wht").replace(/,/g, "")) || 0;
    let duplicateQuery = db
      .from("transactions")
      .select("id")
      .eq("org_id", orgId)
      .eq("ticker", ticker)
      .eq("action", action)
      .eq("trade_date", trade_date)
      .eq("quantity", quantity)
      .eq("price", price);
    if (ref_id) {
      duplicateQuery = db
        .from("transactions")
        .select("id")
        .eq("org_id", orgId)
        .eq("ref_id", ref_id);
    }
    const { data: duplicate } = await duplicateQuery.limit(1).maybeSingle();
    if (duplicate) {
      skipped++;
      continue;
    }
    const { data: tx, error } = await db
      .from("transactions")
      .insert({
        org_id: orgId,
        document_id: documentId,
        ticker,
        action,
        quantity,
        price,
        fees,
        wht,
        trade_date,
        ref_id,
        broker: value(row, "broker"),
        exchange: value(row, "exchange") || "PSX",
        confidence_score: Number.isFinite(confidence) ? confidence : 0.5,
        status:
          (Number.isFinite(confidence) ? confidence : 0.5) >= 0.75 ? "posted" : "needs_review",
        source: {
          via: "document_upload",
          agent_run_id: runId,
          document_id: documentId,
          filename,
        } as never,
      } as never)
      .select("id")
      .single();
    if (error) {
      skipped++;
      extracted.push({ source: row, status: "failed", reason: error.message });
      continue;
    }
    inserted++;
    extracted.push({
      transaction_id: tx.id,
      ticker,
      action,
      quantity,
      price,
      trade_date,
      ref_id,
      status: "posted",
    });
  }
  if (documentId) {
    const { error } = await db
      .from("documents")
      .update({
        status: "done",
        extracted_data: {
          filename,
          processed: rows.length,
          inserted,
          skipped,
          rows: extracted,
        } as never,
      })
      .eq("id", documentId)
      .eq("org_id", orgId);
    if (error)
      throw new Error(
        `Ledger rows saved but document status could not be updated: ${error.message}`,
      );
  }
  return { document_id: documentId, filename, processed: rows.length, inserted, skipped };
}

// ── Continuous, read-only agent monitoring ────────────────────────────────────
// Scheduled sweeps inspect actual tenant records. They do not invent activity,
// mutate financial records, or execute trades.
async function collectAgentMonitorFindings(
  orgId: string,
  roleCode: string,
): Promise<Record<string, unknown>> {
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const staleBefore = new Date(Date.now() - 30 * 60 * 1000).toISOString();

  if (roleCode === "ingestion_sync") {
    const [{ data: connections, error }, { data: watchedSources, error: watchedError }] =
      await Promise.all([
        db
          .from("provider_connections")
          .select("id,provider,label,status,last_sync_at,consecutive_errors")
          .eq("org_id", orgId),
        db
          .from("connected_sources")
          .select("id,source_type,display_name,paused,last_synced_at,watch_expiry")
          .eq("org_id", orgId),
      ]);
    if (error) throw new Error(`Provider health check failed: ${error.message}`);
    if (watchedError) throw new Error(`Cloud source health check failed: ${watchedError.message}`);
    const providerRows = connections ?? [];
    const watchedRows = watchedSources ?? [];
    const stale = providerRows.filter((row) =>
      row.status === "connected" &&
      (!row.last_sync_at || row.last_sync_at < staleBefore)
    );
    const unhealthy = providerRows.filter((row) =>
      row.status === "error" || Number(row.consecutive_errors ?? 0) > 0
    );
    const staleWatches = watchedRows.filter((row) =>
      !row.paused && (!row.last_synced_at || row.last_synced_at < staleBefore)
    );
    return {
      summary: `Checked ${providerRows.length} provider connections and ${watchedRows.length} cloud sources; ${stale.length + staleWatches.length} are stale and ${unhealthy.length} need connection attention.`,
      sources_checked: providerRows.length + watchedRows.length,
      stale_sources: stale.length + staleWatches.length,
      unhealthy_sources: unhealthy.length,
      findings: [
        ...stale.map((row) => `Source ${row.label ?? row.provider} has not synced in 30+ minutes.`),
        ...unhealthy.map((row) => `Source ${row.label ?? row.provider} reports a connection error.`),
        ...staleWatches.map((row) => `Cloud source ${row.display_name ?? row.source_type} has not synced in 30+ minutes.`),
      ],
    };
  }

  if (roleCode === "reconciliation") {
    const [{ data: transactions, error: txError }, { data: flags, error: flagError }] =
      await Promise.all([
        db.from("transactions").select("id,status").eq("org_id", orgId).gte("created_at", since24h).limit(1000),
        db.from("reconciliation_flags").select("id,severity,status").eq("org_id", orgId).eq("status", "open").limit(500),
      ]);
    if (txError) throw new Error(`Ledger reconciliation scan failed: ${txError.message}`);
    if (flagError) throw new Error(`Reconciliation findings scan failed: ${flagError.message}`);
    const needsReview = (transactions ?? []).filter((row) => row.status === "needs_review").length;
    return {
      summary: `Reviewed ${transactions?.length ?? 0} recent ledger rows; ${flags?.length ?? 0} open reconciliation flags and ${needsReview} rows need review.`,
      transactions_checked: transactions?.length ?? 0,
      open_flags: flags?.length ?? 0,
      needs_review: needsReview,
      findings: [
        ...((flags ?? []).slice(0, 25).map((row) => `Open reconciliation flag ${row.id} (${row.severity}).`)),
        ...(needsReview ? [`${needsReview} ledger rows are marked needs_review.`] : []),
      ],
    };
  }

  if (roleCode === "exception_triage") {
    const [{ data: failedJobs, error: jobError }, { data: flags, error: flagError }, { count: reviewCount, error: reviewError }] =
      await Promise.all([
        db.from("agent_jobs").select("id,status,error_message").eq("org_id", orgId).in("status", ["failed", "failed_invariant", "dead_letter"]).gte("created_at", since24h).limit(100),
        db.from("reconciliation_flags").select("id,severity,description").eq("org_id", orgId).eq("status", "open").limit(100),
        db.from("transactions").select("id", { count: "exact", head: true }).eq("org_id", orgId).eq("status", "needs_review"),
      ]);
    if (jobError) throw new Error(`Failed-job triage failed: ${jobError.message}`);
    if (flagError) throw new Error(`Exception triage failed: ${flagError.message}`);
    if (reviewError) throw new Error(`Review backlog scan failed: ${reviewError.message}`);
    return {
      summary: `Triaged ${failedJobs?.length ?? 0} failed jobs, ${flags?.length ?? 0} open flags and ${reviewCount ?? 0} ledger records awaiting review.`,
      failed_jobs: failedJobs?.length ?? 0,
      open_flags: flags?.length ?? 0,
      records_awaiting_review: reviewCount ?? 0,
      findings: [
        ...((failedJobs ?? []).slice(0, 15).map((row) => `Job ${row.id} is ${row.status}: ${row.error_message ?? "no error detail"}`)),
        ...((flags ?? []).slice(0, 15).map((row) => `Open flag: ${row.description}`)),
      ],
    };
  }

  if (roleCode === "compliance_audit") {
    const [{ data: transactions, error: txError }, { count: approvals, error: approvalError }] =
      await Promise.all([
        db.from("transactions").select("id,source,status").eq("org_id", orgId).gte("created_at", since24h).limit(1000),
        db.from("agent_approvals").select("id", { count: "exact", head: true }).eq("org_id", orgId).eq("status", "pending"),
      ]);
    if (txError) throw new Error(`Provenance audit failed: ${txError.message}`);
    if (approvalError) throw new Error(`Approval audit failed: ${approvalError.message}`);
    const missingProvenance = (transactions ?? []).filter((row) => !row.source).length;
    return {
      summary: `Audited ${transactions?.length ?? 0} recent records; ${missingProvenance} lack source provenance and ${approvals ?? 0} actions await approval.`,
      records_audited: transactions?.length ?? 0,
      missing_provenance: missingProvenance,
      pending_approvals: approvals ?? 0,
      findings: [
        ...(missingProvenance ? [`${missingProvenance} recent ledger rows have no source provenance.`] : []),
        ...((approvals ?? 0) ? [`${approvals} actions are awaiting an authorised decision.`] : []),
      ],
    };
  }

  // Reliability & Maintenance is the fallback only for its explicit role code.
  const [{ data: jobs, error: jobError }, { data: sources, error: sourceError }] =
    await Promise.all([
      db.from("agent_jobs").select("id,status,created_at,updated_at").eq("org_id", orgId).gte("created_at", since24h).limit(1000),
      db.from("provider_connections").select("id,status,last_sync_at,consecutive_errors").eq("org_id", orgId),
    ]);
  if (jobError) throw new Error(`Queue health scan failed: ${jobError.message}`);
  if (sourceError) throw new Error(`Provider health scan failed: ${sourceError.message}`);
  const stuck = (jobs ?? []).filter((job) =>
    ["pending", "running"].includes(job.status) && job.created_at < staleBefore
  ).length;
  const deadLetters = (jobs ?? []).filter((job) => job.status === "dead_letter").length;
  const sourceErrors = (sources ?? []).filter((source) =>
    source.status === "error" || Number(source.consecutive_errors ?? 0) > 0
  ).length;
  return {
    summary: `Checked queue health: ${stuck} jobs are older than 30 minutes, ${deadLetters} are dead-lettered and ${sourceErrors} sources report errors.`,
    jobs_checked: jobs?.length ?? 0,
    stuck_jobs: stuck,
    dead_letter_jobs: deadLetters,
    source_errors: sourceErrors,
    findings: [
      ...(stuck ? [`${stuck} jobs have remained queued or running for more than 30 minutes.`] : []),
      ...(deadLetters ? [`${deadLetters} jobs are in the dead-letter queue.`] : []),
      ...(sourceErrors ? [`${sourceErrors} connected sources report repeated errors.`] : []),
    ],
  };
}

// AI interpretation is additive: deterministic database scans remain the source of truth.
async function handleAgentMonitor(
  orgId: string,
  roleCode: string,
): Promise<Record<string, unknown>> {
  const evidence = await collectAgentMonitorFindings(orgId, roleCode);
  if (!OPENROUTER_KEY) {
    return {
      ...evidence,
      ai_enrichment: {
        status: "not_configured",
        message: "Add OPENROUTER_API_KEY as a server-side Edge Function secret to enable AI analysis.",
      },
    };
  }

  const actionableFindings = Array.isArray(evidence.findings) ? evidence.findings : [];
  if (actionableFindings.length === 0) {
    return { ...evidence, ai_enrichment: { status: "skipped_no_findings" } };
  }

  // Free-model routing is rate-limited. Avoid repeating AI analysis for the same
  // role more than once per six hours; deterministic scans still run every pulse.
  const cooldownSince = new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString();
  const { data: recentAiJobs, error: cooldownError } = await db
    .from("agent_jobs")
    .select("id,updated_at,result_summary")
    .eq("org_id", orgId)
    .eq("agent_role_code", roleCode)
    .eq("status", "done")
    .gte("updated_at", cooldownSince)
    .order("updated_at", { ascending: false })
    .limit(20);
  const recentAiAnalysis = (recentAiJobs ?? []).find((job) => {
    const summary = job.result_summary as Record<string, unknown> | null;
    const enrichment = summary?.["ai_enrichment"] as Record<string, unknown> | undefined;
    return ["completed", "unavailable"].includes(String(enrichment?.["status"] ?? ""));
  });
  if (cooldownError) {
    console.warn("[agent-runner] AI cooldown check failed; continuing with bounded AI analysis:", cooldownError.message);
  } else if (recentAiAnalysis) {
    return {
      ...evidence,
      ai_enrichment: {
        status: "cooldown",
        message: "A recent AI attempt exists; deterministic monitoring continues without another model request.",
        last_analysis_at: recentAiAnalysis.updated_at,
      },
    };
  }

  try {
    const settings = await getOpenRouterSettings();
    if (!settings.enabled) {
      return { ...evidence, ai_enrichment: { status: "disabled" } };
    }
    const analysis = await callLLM(
      "You are PSXL's financial operations analyst. Interpret only the supplied deterministic monitoring evidence. Do not invent transactions, amounts, events, or causes. Do not execute actions or recommend automatic ledger changes. Return concise JSON with: executive_summary (string), priority (low|medium|high|critical), key_insights (array of strings), recommended_reviews (array of strings). If evidence is empty, say no actionable issue was detected.",
      JSON.stringify({
        agent_role: roleCode,
        deterministic_summary: evidence.summary,
        deterministic_findings: evidence.findings ?? [],
        metrics: Object.fromEntries(
          Object.entries(evidence).filter(([key]) => key !== "findings" && key !== "summary"),
        ),
      }),
    );
    const normalized = typeof analysis === "string"
      ? (() => { try { return JSON.parse(analysis); } catch { return { executive_summary: analysis }; } })()
      : analysis;
    return {
      ...evidence,
      ai_enrichment: {
        status: "completed",
        model: settings.model,
        analysis: normalized,
      },
    };
  } catch (error) {
    console.error("[agent-runner] AI enrichment failed; preserving deterministic findings:", error);
    return {
      ...evidence,
      ai_enrichment: {
        status: "unavailable",
        message: error instanceof Error ? error.message : String(error),
      },
    };
  }
}

// ── Main handler ──────────────────────────────────────────────────────────────
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "authorization,content-type,x-psxl-autopilot-secret",
      },
    });
  }

  const authorization = req.headers.get("authorization") ?? "";
  const suppliedAutopilotSecret = req.headers.get("x-psxl-autopilot-secret") ??
    (authorization.toLowerCase().startsWith("bearer ") ? authorization.slice(7).trim() : "");
  if (!SUPABASE_SECRET || !PSXL_AUTOPILOT_SECRET ||
      suppliedAutopilotSecret !== PSXL_AUTOPILOT_SECRET) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }

  let activeJobId: string | null = null;
  let activeOrgId: string | null = null;
  let activeDocumentId: string | null = null;
  try {
    // Idempotent 15-minute scheduling is performed by the Edge Function itself.
    // The GitHub scheduler only holds a dedicated PSXL invocation secret, never a DB admin key.
    const { error: heartbeatError } = await db.rpc("schedule_heartbeat");
    if (heartbeatError) throw new Error(`PSXL heartbeat scheduling failed: ${heartbeatError.message}`);

    // Dequeue one pending job
    const { data: job, error: dqErr } = await db.rpc("dequeue_agent_job", {
      p_worker_id: "edge-fn",
    });
    if (dqErr || !job) {
      return new Response(JSON.stringify({ message: "no jobs" }), { status: 200 });
    }

    const orgId = job.org_id as string;
    const jobId = job.id as string;
    activeJobId = jobId;
    const runId = job.run_id as string;
    const trigger = job.trigger_type as string;
    const payload = (job.trigger_payload ?? {}) as Record<string, unknown>;
    activeOrgId = job.org_id as string;
    activeDocumentId = typeof payload["document_id"] === "string" ? payload["document_id"] : null;

    // Explicit uploads must work even when optional autonomous monitoring is off.
    if (!["cron_nightly", "cron_monthly", "upload"].includes(trigger)) {
      const { data: flags } = await db
        .from("org_feature_flags")
        .select("autonomous_agent")
        .eq("org_id", orgId)
        .maybeSingle();

      if (!flags?.autonomous_agent) {
        await db.rpc("complete_agent_job", {
          p_job_id: jobId,
          p_status: "done",
          p_result: { skipped: "autonomous_agent_disabled" },
        });
        return new Response(JSON.stringify({ skipped: true }), { status: 200 });
      }
    }

    let result: Record<string, unknown> = {};

    switch (trigger) {
      case "cron_nightly":
        result = await handleNightlyReconcile(orgId, runId);
        break;
      case "cron_monthly":
        result = await handleMonthlyTaxRun(orgId);
        break;
      case "agent_monitor":
        result = await handleAgentMonitor(
          orgId,
          typeof job.agent_role_code === "string" ? job.agent_role_code : "reliability_maintenance",
        );
        break;
      case "ingestion":
      case "upload":
      case "sheet_change":
        result = await handleIngestion(orgId, runId, payload);
        break;
      default:
        result = { message: `unhandled trigger: ${trigger}` };
    }

    // A successful ingestion fans out real follow-up work to the other
    // enabled workspace agents. Each role receives its own idempotent queue item.
    if (["ingestion", "upload", "sheet_change"].includes(trigger) && Number(result["inserted"] ?? 0) > 0) {
      const { data: featureFlags } = await db
        .from("org_feature_flags")
        .select("autonomous_agent")
        .eq("org_id", orgId)
        .maybeSingle();
      if (featureFlags?.autonomous_agent) {
        const followupRoles = ["reconciliation", "exception_triage", "compliance_audit", "reliability_maintenance"];
        const { data: roleConfigs, error: roleError } = await db
          .from("agent_role_configs")
          .select("role_code")
          .eq("org_id", orgId)
          .eq("enabled", true)
          .in("role_code", followupRoles);
        if (roleError) {
          console.warn("[agent-runner] follow-up agent roles could not be loaded:", roleError.message);
        } else {
          const followupJobs = (roleConfigs ?? []).map((config) => ({
            org_id: orgId,
            trigger_type: "agent_monitor",
            agent_role_code: config.role_code,
            trigger_payload: {
              reason: "post_ingestion",
              parent_job_id: jobId,
              source_document_id: activeDocumentId,
              inserted: Number(result["inserted"] ?? 0),
            },
            idempotency_key: `post-ingestion:${jobId}:${config.role_code}`,
          }));
          if (followupJobs.length) {
            const { error: followupError } = await db.from("agent_jobs").insert(followupJobs);
            if (followupError && followupError.code !== "23505") {
              console.warn("[agent-runner] follow-up agent jobs could not be queued:", followupError.message);
            }
          }
        }
      }
    }

    // Invariant checks
    const failures = await checkInvariants(orgId, runId);
    if (failures.length > 0) {
      await db.rpc("revert_run", { p_run_id: runId });
      await db.rpc("complete_agent_job", {
        p_job_id: jobId,
        p_status: "failed_invariant",
        p_error: failures.join("; "),
        p_result: { failures },
      });
      return new Response(JSON.stringify({ failed_invariant: true, failures }), { status: 200 });
    }

    await db.rpc("complete_agent_job", { p_job_id: jobId, p_status: "done", p_result: result });
    return new Response(JSON.stringify({ ok: true, result }), { status: 200 });
  } catch (e) {
    const msg = (e as Error)?.message ?? String(e);
    console.error("[agent-runner]", msg);
    if (activeDocumentId && activeOrgId) {
      await db
        .from("documents")
        .update({ status: "failed", extracted_data: { error: msg } as never })
        .eq("id", activeDocumentId)
        .eq("org_id", activeOrgId);
    }
    if (activeJobId) {
      await db.rpc("complete_agent_job", {
        p_job_id: activeJobId,
        p_status: "failed",
        p_error: msg,
        p_result: { error: msg },
      });
    }
    return new Response(JSON.stringify({ error: msg }), { status: 500 });
  }
});
