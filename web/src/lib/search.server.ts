import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Hospital, HospitalStatus, SearchResult } from "./hospital";

export const PAGE_SIZE = 20;

type Row = {
  hira_id: string; name: string; kind: string; depts: string; specialist_depts: string; bizno: string | null;
  match_method: string | null; sido: string; sggu: string; address: string; phone: string | null;
  status: HospitalStatus | null; closed_on: string | null; suspended_from: string | null; suspended_to: string | null;
  total: number;
};

let client: SupabaseClient | null = null;

function db() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL, SUPABASE_ANON_KEY가 필요하다");
  client ??= createClient(url, key, { auth: { persistSession: false } });
  return client;
}

export function toHospital(r: Row): Hospital {
  return {
    hiraId: r.hira_id, name: r.name, kind: r.kind, depts: r.depts, sido: r.sido, sggu: r.sggu, address: r.address,
    phone: r.phone, bizno: r.bizno, matchMethod: r.match_method, status: r.status, closedOn: r.closed_on,
    suspendedFrom: r.suspended_from, suspendedTo: r.suspended_to,
  };
}

export async function searchHospitals(p: { q: string; sido: string | null; sggu: string | null; page: number }): Promise<SearchResult> {
  const { data, error } = await db().rpc("search_hospitals", {
    q: p.q, region_sido: p.sido, region_sggu: p.sggu, max_rows: PAGE_SIZE, page_offset: (p.page - 1) * PAGE_SIZE,
  });
  if (error) throw new Error(`search_hospitals: ${error.message}`);
  const rows = (data ?? []) as Row[];
  return { total: rows[0]?.total ?? 0, page: p.page, pageSize: PAGE_SIZE, items: rows.map(toHospital) };
}

export type Regions = Record<string, string[]>;

export async function listRegions(): Promise<Regions> {
  const { data, error } = await db().rpc("list_regions");
  if (error) throw new Error(`list_regions: ${error.message}`);
  const out: Regions = {};
  for (const r of (data ?? []) as { sido: string; sggu: string }[]) (out[r.sido] ??= []).push(r.sggu);
  return out;
}
