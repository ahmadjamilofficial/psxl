// ─── Integration service (server only) ───────────────────────────────────────
// Owns the connection lifecycle: configure → verify → sync → disconnect.
// Rules enforced here (not in the UI):
//   • a connection is only "connected" after a genuine adapter test passed
//   • credentials are encrypted before they touch the database
//   • sync is idempotent per request_id and per normalized record
//   • every state change writes an audit row

import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { transactionDedupeKey } from "./adapters.server";
import { getAdapter, isKnownProvider } from "./registry.server";
import {
  CredentialKeyMissingError,
  credentialStorageConfigured,
  decryptCredentials,
  encryptCredentials,
} from "./crypto.server";
import type { AdapterTestResult, NormalizedTransaction } from "./types";

export class IntegrationError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
    this.name = "IntegrationError";
  }
}

// Untyped admin client: these tables are newer than the generated Database type.
// The request-scoped user client is bound so inserts still work when the
// service-role key is not present (RLS allows org members to manage rows).
let boundClient: SupabaseClient | null = null;

export function bindIntegrationsClient(client: SupabaseClient | null) {
  boundClient = client;
}

function getDb(): SupabaseClient {
  // The request-scoped client authenticates the caller, but derived integration
  // tables intentionally have no authenticated INSERT policy. Use the trusted
  // server client for all persistence after the route has checked org membership.
  void boundClient;
  return supabaseAdmin as unknown as SupabaseClient;
}

const db = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const client = getDb() as unknown as Record<PropertyKey, unknown>;
    const value = client[prop];
    return typeof value === "function"
      ? (value as (...args: unknown[]) => unknown).bind(client)
      : value;
  },
});

function publicConfig(config: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!config || typeof config !== "object") return out;
  for (const [key, value] of Object.entries(config as Record<string, unknown>)) {
    if (key === "__sealed") continue;
    if (typeof value === "string") out[key] = value;
  }
  return out;
}

const MAX_RECORDS_PER_SYNC = 5_000;

async function audit(entry: {
  orgId: string;
  connectionId: string | null;
  actorId: string | null;
  action: string;
  detail?: Record<string, unknown>;
}): Promise<void> {
  try {
    await db.from("integration_audit").insert({
      org_id: entry.orgId,
      connection_id: entry.connectionId,
      actor_id: entry.actorId,
      action: entry.action,
      detail: entry.detail ?? {},
    });
  } catch {
    // Audit is best-effort; never block a live connection on it.
  }
}

async function loadConnection(orgId: string, connectionId: string) {
  const { data, error } = await db
    .from("provider_connections")
    .select("*")
    .eq("id", connectionId)
    .eq("org_id", orgId)
    .maybeSingle();
  if (error) throw new IntegrationError(error.message, 500);
  if (!data) throw new IntegrationError("Connection not found", 404);
  return data as Record<string, unknown>;
}

async function loadCredentials(
  orgId: string,
  connectionId: string,
): Promise<Record<string, string>> {
  const { data } = await db
    .from("provider_credentials")
    .select("ciphertext,iv,auth_tag,key_version")
    .eq("connection_id", connectionId)
    .eq("org_id", orgId)
    .maybeSingle();
  const sealed = data
    ? {
        ciphertext: data.ciphertext as string,
        iv: data.iv as string,
        authTag: data.auth_tag as string,
        keyVersion: Number(data.key_version ?? 1),
      }
    : await loadSealedFromConfig(orgId, connectionId);
  if (!sealed) return {};
  try {
    return decryptCredentials(sealed);
  } catch {
    // Ciphertext unreadable (rotated key or tampering). Treat as unconfigured
    // rather than guessing — the user must re-enter credentials.
    throw new IntegrationError(
      "Stored credentials could not be decrypted. Re-enter them to reconnect.",
      409,
    );
  }
}

async function loadSealedFromConfig(orgId: string, connectionId: string) {
  const { data } = await db
    .from("provider_connections")
    .select("config")
    .eq("id", connectionId)
    .eq("org_id", orgId)
    .maybeSingle();
  const sealed = (data?.config as { __sealed?: Record<string, unknown> } | null)?.__sealed;
  if (!sealed || typeof sealed !== "object") return null;
  const ciphertext = sealed["ciphertext"];
  const iv = sealed["iv"];
  const authTag = sealed["authTag"] ?? sealed["auth_tag"];
  if (typeof ciphertext !== "string" || typeof iv !== "string" || typeof authTag !== "string") {
    return null;
  }
  return {
    ciphertext,
    iv,
    authTag,
    keyVersion: Number(sealed["keyVersion"] ?? sealed["key_version"] ?? 1),
  };
}

// ── Create ─────────────────────────────────────────────────────────────────────

export interface CreateConnectionInput {
  orgId: string;
  actorId: string;
  provider: string;
  label: string;
  credentials: Record<string, string>;
  config: Record<string, string>;
}

export async function createConnection(input: CreateConnectionInput) {
  if (!isKnownProvider(input.provider)) {
    throw new IntegrationError(`Unknown provider: ${input.provider}`, 400);
  }
  const adapter = getAdapter(input.provider)!;
  const label = input.label.trim();
  if (!label) throw new IntegrationError("A label is required", 400);

  const provided = Object.fromEntries(
    Object.entries(input.credentials).filter(([, v]) => typeof v === "string" && v.trim() !== ""),
  );
  if (adapter.requiresCredentials) {
    const missing = adapter.credentialFields
      .filter((f) => f.required && !provided[f.key])
      .map((f) => f.label);
    if (missing.length) {
      throw new IntegrationError(`Missing required credentials: ${missing.join(", ")}`, 400);
    }
  }

  if (Object.keys(provided).length && !credentialStorageConfigured()) {
    throw new IntegrationError(
      "Credential storage is not configured. Set WAB_CREDENTIAL_KEY in the server environment before connecting a provider that needs secrets.",
      503,
    );
  }

  const { data: connection, error } = await db
    .from("provider_connections")
    .insert({
      org_id: input.orgId,
      provider: input.provider,
      category: adapter.category,
      label,
      status: "unconfigured",
      credentials_set: Object.keys(provided).length > 0,
      config: input.config,
      created_by: input.actorId,
    })
    .select("*")
    .single();
  if (error) throw new IntegrationError(error.message, 500);

  const connectionId = connection.id as string;

  if (Object.keys(provided).length) {
    const encrypted = encryptCredentials(provided);
    const { error: credError } = await db.from("provider_credentials").insert({
      connection_id: connectionId,
      org_id: input.orgId,
      ciphertext: encrypted.ciphertext,
      iv: encrypted.iv,
      auth_tag: encrypted.authTag,
      key_version: encrypted.keyVersion,
    });
    if (credError) {
      // Service-role may be missing; keep a sealed blob on the connection row.
      await db
        .from("provider_connections")
        .update({
          config: { ...input.config, __sealed: encrypted },
        })
        .eq("id", connectionId);
    }
  }

  await audit({ orgId: input.orgId, connectionId, actorId: input.actorId, action: "created" });

  // Verify immediately: status is only "connected" if the provider confirms.
  const test = await testConnection({ orgId: input.orgId, connectionId, actorId: input.actorId });
  let sync: SyncResult | null = null;
  if (test.ok) {
    try {
      sync = await syncConnection({
        orgId: input.orgId,
        connectionId,
        actorId: input.actorId,
        trigger: "manual",
      });
    } catch (error) {
      sync = {
        ok: false,
        runId: null,
        accountsUpserted: 0,
        transactionsInserted: 0,
        transactionsSkipped: 0,
        message: `Provider verified, but the first sync could not be persisted. Retry sync now. ${(error as Error).message}`,
      };
    }
  }
  return { connectionId, test, sync };
}

// ── Test ───────────────────────────────────────────────────────────────────────

export async function testConnection(input: {
  orgId: string;
  connectionId: string;
  actorId: string | null;
}): Promise<AdapterTestResult> {
  const connection = await loadConnection(input.orgId, input.connectionId);
  const adapter = getAdapter(String(connection["provider"]));
  if (!adapter) throw new IntegrationError("No adapter available for this provider", 400);

  const credentials = await loadCredentials(input.orgId, input.connectionId);
  const config = publicConfig(connection["config"]);

  let result: AdapterTestResult;
  try {
    result = await adapter.test({ credentials, config });
  } catch (error) {
    result = { ok: false, message: (error as Error).message };
  }

  await db
    .from("provider_connections")
    .update({
      status: result.ok ? "connected" : "error",
      permissions: result.permissions ?? {},
      last_error: result.ok ? null : result.message,
      last_error_at: result.ok ? null : new Date().toISOString(),
      consecutive_errors: result.ok ? 0 : Number(connection["consecutive_errors"] ?? 0) + 1,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.connectionId)
    .eq("org_id", input.orgId);

  await audit({
    orgId: input.orgId,
    connectionId: input.connectionId,
    actorId: input.actorId,
    action: result.ok ? "tested" : "failed",
    detail: { ok: result.ok, message: result.message },
  });

  return result;
}

// ── Sync ───────────────────────────────────────────────────────────────────────

export interface SyncInput {
  orgId: string;
  connectionId: string;
  actorId: string | null;
  requestId?: string | undefined;
  trigger?: "manual" | "schedule" | "webhook" | "retry";
}

export interface SyncResult {
  ok: boolean;
  runId: string | null;
  accountsUpserted: number;
  transactionsInserted: number;
  transactionsSkipped: number;
  message: string;
  /** True when this call returned a previously completed run instead of re-syncing. */
  deduplicated?: boolean;
}

async function enqueuePostSyncAgentJobs(input: {
  orgId: string;
  connectionId: string;
  runId: string;
  provider: string;
  inserted: number;
  ledgerPosted: number;
}): Promise<{ queued: number; warning?: string }> {
  if (input.inserted === 0 && input.ledgerPosted === 0) return { queued: 0 };

  const { data: flags, error: flagError } = await db
    .from("org_feature_flags")
    .select("autonomous_agent")
    .eq("org_id", input.orgId)
    .maybeSingle();
  if (flagError) return { queued: 0, warning: "Could not check autonomous agent settings." };
  if (!flags?.autonomous_agent) return { queued: 0 };

  const { data: roles, error: rolesError } = await db
    .from("agent_role_configs")
    .select("role_code")
    .eq("org_id", input.orgId)
    .eq("enabled", true);
  if (rolesError) return { queued: 0, warning: "Could not load enabled agent roles." };
  const rows = (roles ?? []).map((role) => ({
    org_id: input.orgId,
    trigger_type: "agent_monitor",
    agent_role_code: role.role_code,
    trigger_payload: {
      reason: "provider_sync",
      connection_id: input.connectionId,
      sync_run_id: input.runId,
      provider: input.provider,
      source_rows_imported: input.inserted,
      ledger_rows_posted: input.ledgerPosted,
    },
    idempotency_key: `provider-sync:${input.runId}:${role.role_code}`,
  }));
  if (!rows.length) return { queued: 0 };

  const { error } = await db.from("agent_jobs").insert(rows as never);
  if (error && error.code !== "23505") {
    return { queued: 0, warning: "Source sync succeeded, but agent jobs could not be queued." };
  }
  return { queued: rows.length };
}

export async function syncConnection(input: SyncInput): Promise<SyncResult> {
  const connection = await loadConnection(input.orgId, input.connectionId);
  const adapter = getAdapter(String(connection["provider"]));
  if (!adapter) throw new IntegrationError("No adapter available for this provider", 400);

  if (connection["status"] === "disconnected") {
    throw new IntegrationError("Connection is disconnected. Reconnect before syncing.", 409);
  }

  // Idempotency: a repeated request_id returns the original outcome.
  if (input.requestId) {
    const { data: existing } = await db
      .from("provider_sync_runs")
      .select("*")
      .eq("connection_id", input.connectionId)
      .eq("request_id", input.requestId)
      .maybeSingle();
    if (existing) {
      if (existing.status === "running") {
        throw new IntegrationError("A sync with this request id is already running", 409);
      }
      return {
        ok: existing.status === "succeeded",
        runId: existing.id as string,
        accountsUpserted: Number(existing.accounts_upserted ?? 0),
        transactionsInserted: Number(existing.transactions_upserted ?? 0),
        transactionsSkipped: Number(existing.transactions_skipped ?? 0),
        message: String(existing.error ?? "Existing run returned"),
        deduplicated: true,
      };
    }
  }

  // GoCardless explicitly documents that some banks may limit each account
  // endpoint to as few as four successful calls per day. Avoid exhausting those
  // quotas when the general Autopilot schedule runs every 15 minutes.
  if (String(connection["provider"]) === "gocardless_bank" && connection["last_sync_at"]) {
    const lastSync = Date.parse(String(connection["last_sync_at"]));
    const minimumIntervalMs = 8 * 60 * 60 * 1000;
    if (Number.isFinite(lastSync) && Date.now() - lastSync < minimumIntervalMs) {
      const nextSyncAt = new Date(lastSync + minimumIntervalMs).toISOString();
      return {
        ok: true, runId: null, accountsUpserted: 0, transactionsInserted: 0, transactionsSkipped: 0,
        message: `GoCardless sync skipped to respect bank API rate limits. Next sync after ${nextSyncAt}; use statement import if you need a more frequent update.`,
      };
    }
  }

  const trigger = input.trigger ?? "manual";
  const { data: run, error: runError } = await db
    .from("provider_sync_runs")
    .insert({
      org_id: input.orgId,
      connection_id: input.connectionId,
      request_id: input.requestId ?? null,
      trigger,
      status: "running",
    })
    .select("id")
    .single();
  if (runError) throw new IntegrationError(runError.message, 500);
  const runId = run.id as string;

  const credentials = await loadCredentials(input.orgId, input.connectionId);
  const config = publicConfig(connection["config"]);
  const since = connection["last_sync_at"] ? String(connection["last_sync_at"]) : undefined;

  try {
    const accounts = await adapter.fetchAccounts({ credentials, config });
    const transactions = (await adapter.fetchTransactions({ credentials, config }, since)).slice(
      0,
      MAX_RECORDS_PER_SYNC,
    );

    for (const account of accounts) {
      await db.from("provider_accounts").upsert(
        {
          org_id: input.orgId,
          connection_id: input.connectionId,
          external_id: account.externalId,
          account_type: account.accountType,
          currency: account.currency,
          balance: account.balance,
          available: account.available,
          as_of: account.asOf,
          source_ref: account.sourceRef ?? null,
          raw: account.raw,
        },
        { onConflict: "connection_id,external_id" },
      );
    }

    const { inserted, skipped } = await upsertTransactions(
      input.orgId,
      input.connectionId,
      String(connection["provider"]),
      transactions,
    );

    // Provider rows are the durable ingestion layer. Project trade-like rows into
    // the canonical tables that power overview, tax, reconciliation and ledger
    // screens. The provider dedupe key makes retries insert-only and idempotent.
    const ledgerPosted = await projectProviderTransactions({
      orgId: input.orgId,
      connectionId: input.connectionId,
      provider: String(connection["provider"]),
      label: String(connection["label"] ?? connection["provider"]),
      transactions,
    });

    const now = new Date().toISOString();
    await db
      .from("provider_sync_runs")
      .update({
        status: "succeeded",
        finished_at: now,
        accounts_upserted: accounts.length,
        transactions_upserted: inserted,
        transactions_skipped: skipped,
        metadata: {
          provider: connection["provider"],
          since: since ?? null,
          ledger_posted: ledgerPosted,
        },
      })
      .eq("id", runId);

    await db
      .from("provider_connections")
      .update({
        status: "connected",
        last_sync_at: now,
        last_sync_status: "succeeded",
        last_error: null,
        last_error_at: null,
        consecutive_errors: 0,
        updated_at: now,
      })
      .eq("id", input.connectionId)
      .eq("org_id", input.orgId);

    await audit({
      orgId: input.orgId,
      connectionId: input.connectionId,
      actorId: input.actorId,
      action: "synced",
      detail: { runId, accounts: accounts.length, inserted, skipped },
    });

    const agentDispatch = await enqueuePostSyncAgentJobs({
      orgId: input.orgId,
      connectionId: input.connectionId,
      runId,
      provider: String(connection["provider"]),
      inserted,
      ledgerPosted,
    });

    return {
      ok: true,
      runId,
      accountsUpserted: accounts.length,
      transactionsInserted: inserted,
      transactionsSkipped: skipped,
      message: `${accounts.length} account(s), ${inserted} new source row(s), ${ledgerPosted} posted to the ledger, ${skipped} unchanged.${agentDispatch.queued ? ` Queued ${agentDispatch.queued} agent monitoring jobs.` : ""}${agentDispatch.warning ? ` ${agentDispatch.warning}` : ""}`,
    };
  } catch (error) {
    const message = (error as Error).message;
    const now = new Date().toISOString();
    await db
      .from("provider_sync_runs")
      .update({ status: "failed", finished_at: now, error: message })
      .eq("id", runId);
    await db
      .from("provider_connections")
      .update({
        status: "error",
        last_sync_status: "failed",
        last_error: message,
        last_error_at: now,
        consecutive_errors: Number(connection["consecutive_errors"] ?? 0) + 1,
        updated_at: now,
      })
      .eq("id", input.connectionId)
      .eq("org_id", input.orgId);
    await audit({
      orgId: input.orgId,
      connectionId: input.connectionId,
      actorId: input.actorId,
      action: "failed",
      detail: { runId, message },
    });
    throw new IntegrationError(message, 502);
  }
}

/** Insert-only, deduplicated by provider-stable key. Never overwrites history. */
async function upsertTransactions(
  orgId: string,
  connectionId: string,
  provider: string,
  transactions: NormalizedTransaction[],
): Promise<{ inserted: number; skipped: number }> {
  const byKey = new Map<string, NormalizedTransaction>();
  for (const tx of transactions) {
    byKey.set(transactionDedupeKey(provider, `${connectionId}:${tx.externalId}`), tx);
  }
  const keys = [...byKey.keys()];
  if (!keys.length) return { inserted: 0, skipped: 0 };

  const existing = new Set<string>();
  for (let i = 0; i < keys.length; i += 200) {
    const slice = keys.slice(i, i + 200);
    const { data } = await db
      .from("provider_transactions")
      .select("dedupe_key")
      .eq("connection_id", connectionId)
      .in("dedupe_key", slice);
    for (const row of (data ?? []) as Array<{ dedupe_key: string }>) existing.add(row.dedupe_key);
  }

  const rows = keys
    .filter((key) => !existing.has(key))
    .map((key) => {
      const tx = byKey.get(key)!;
      return {
        org_id: orgId,
        connection_id: connectionId,
        account_external_id: tx.accountExternalId ?? null,
        external_id: tx.externalId,
        dedupe_key: key,
        kind: tx.kind,
        side: tx.side ?? null,
        instrument: tx.instrument ?? null,
        quantity: tx.quantity ?? null,
        price: tx.price ?? null,
        amount: tx.amount ?? null,
        fees: tx.fees ?? 0,
        currency: tx.currency,
        occurred_at: tx.occurredAt,
        settled_at: tx.settledAt ?? null,
        source_ref: tx.sourceRef ?? null,
        raw: tx.raw,
      };
    });

  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db.from("provider_transactions").insert(rows.slice(i, i + 500));
    if (error) throw new Error(`Failed to persist transactions: ${error.message}`);
  }

  return { inserted: rows.length, skipped: keys.length - rows.length };
}

async function projectProviderTransactions(input: {
  orgId: string;
  connectionId: string;
  provider: string;
  label: string;
  transactions: NormalizedTransaction[];
}): Promise<number> {
  const tradeRows = input.transactions.flatMap((tx) => {
    const action =
      tx.side === "buy"
        ? "BUY"
        : tx.side === "sell"
          ? "SELL"
          : tx.kind === "dividend"
            ? "DIV"
            : null;
    const quantity = Number(tx.quantity ?? 0);
    if (!action || !tx.instrument || !Number.isFinite(quantity) || quantity <= 0) return [];
    const amount = Number(tx.amount ?? 0);
    const price = Number(tx.price ?? (quantity ? Math.abs(amount) / quantity : 0));
    if (!Number.isFinite(price) || price < 0) return [];
    const dedupeKey = transactionDedupeKey(
      input.provider,
      `${input.connectionId}:${tx.externalId}`,
    );
    return [
      {
        org_id: input.orgId,
        ticker: tx.instrument.split("/")[0]?.trim().toUpperCase() || tx.instrument.toUpperCase(),
        action,
        quantity,
        price,
        fees: Number(tx.fees ?? 0) || 0,
        wht: 0,
        trade_date: new Date(tx.occurredAt).toISOString().slice(0, 10),
        ref_id: `provider:${dedupeKey}`,
        confidence_score: 1,
        status: "posted",
        exchange: input.provider.toUpperCase(),
        currency: tx.currency.toUpperCase(),
        broker: input.label,
        source: {
          provider: input.provider,
          connection_id: input.connectionId,
          provider_transaction_id: tx.externalId,
          source_ref: tx.sourceRef ?? null,
        },
      },
    ];
  });

  if (!tradeRows.length) return 0;
  const refs = tradeRows.map((row) => row.ref_id);
  const { data: existing, error: existingError } = await db
    .from("transactions")
    .select("id,ref_id")
    .eq("org_id", input.orgId)
    .in("ref_id", refs);
  if (existingError) throw new Error(`Could not check canonical ledger: ${existingError.message}`);
  const existingRefs = new Set((existing ?? []).map((row) => String(row.ref_id)));
  const newRows = tradeRows.filter((row) => !existingRefs.has(row.ref_id));
  if (!newRows.length) return 0;

  const { data: inserted, error: insertError } = await db
    .from("transactions")
    .insert(newRows as never)
    .select("id,action,quantity,price,fees");
  if (insertError)
    throw new Error(`Could not post imported transactions to the ledger: ${insertError.message}`);

  const ledgerRows = (inserted ?? []).map((row) => {
    const gross = Number(row.quantity ?? 0) * Number(row.price ?? 0);
    const fees = Number(row.fees ?? 0);
    const direction = row.action === "SELL" || row.action === "DIV" ? 1 : -1;
    return {
      org_id: input.orgId,
      transaction_id: row.id,
      entry_type: row.action === "DIV" ? "dividend" : row.action === "BUY" ? "buy" : "sell",
      amount: direction * gross - (row.action === "BUY" ? fees : -fees),
      balance_after: 0,
    };
  });
  if (ledgerRows.length) {
    const { error: ledgerError } = await db.from("ledger_entries").insert(ledgerRows as never);
    if (ledgerError)
      throw new Error(`Could not post imported entries to the ledger: ${ledgerError.message}`);
  }
  return newRows.length;
}

// ── Disconnect ─────────────────────────────────────────────────────────────────

export async function disconnectConnection(input: {
  orgId: string;
  connectionId: string;
  actorId: string | null;
}): Promise<void> {
  await loadConnection(input.orgId, input.connectionId);

  // Credentials are destroyed, not merely flagged. Normalized history stays
  // intact so the ledger keeps its provenance.
  await db
    .from("provider_credentials")
    .delete()
    .eq("connection_id", input.connectionId)
    .eq("org_id", input.orgId);

  await db
    .from("provider_connections")
    .update({
      status: "disconnected",
      credentials_set: false,
      permissions: {},
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.connectionId)
    .eq("org_id", input.orgId);

  await audit({
    orgId: input.orgId,
    connectionId: input.connectionId,
    actorId: input.actorId,
    action: "disconnected",
  });
}

export { CredentialKeyMissingError, credentialStorageConfigured };
