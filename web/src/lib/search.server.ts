import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { connection } from "next/server";
import type { Hospital, HospitalPage, HospitalStatus, SearchResult } from "./hospital";
import type { ProductGroup, ProductSearchResult } from "./product";

export const PAGE_SIZE = 20;

type Row = {
  hira_id: string; page_id: string; name: string; kind: string; depts: string; specialist_depts: string; bizno: string | null;
  match_method: string | null; sido: string; sggu: string; address: string; phone: string | null;
  status: HospitalStatus | null; closed_on: string | null; suspended_from: string | null; suspended_to: string | null;
  total: number;
};

let client: SupabaseClient | null = null;

function db() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL, SUPABASE_ANON_KEY가 필요하다");
  client ??= createClient(url, key, {
    auth: { persistSession: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
  return client;
}

export function toHospital(r: Row): Hospital {
  return {
    hiraId: r.hira_id, pageId: r.page_id, name: r.name, kind: r.kind, depts: r.depts, sido: r.sido, sggu: r.sggu, address: r.address,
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

type PageRow = Omit<Row, "hira_id" | "specialist_depts" | "total"> & {
  same_name: { page_id: string; address: string; bizno: string | null }[];
};

export function toHospitalPage(r: PageRow): HospitalPage {
  return {
    pageId: r.page_id, name: r.name, kind: r.kind, depts: r.depts, sido: r.sido, sggu: r.sggu, address: r.address,
    phone: r.phone, bizno: r.bizno, matchMethod: r.match_method, status: r.status, closedOn: r.closed_on,
    suspendedFrom: r.suspended_from, suspendedTo: r.suspended_to,
    sameName: r.same_name.map((o) => ({ pageId: o.page_id, address: o.address, bizno: o.bizno })),
  };
}

export function isPageId(id: string) {
  return /^[0-9a-f]{10}$/.test(id);
}

// 정정·공개 제외가 다음 요청부터 반영되도록 응답을 장기 캐시하지 않는다.
export async function getHospitalPage(pageId: string): Promise<HospitalPage | null> {
  await connection();
  if (!isPageId(pageId)) return null;
  const { data, error } = await db().rpc("hospital_page", { p_page_id: pageId });
  if (error) throw new Error(`hospital_page: ${error.message}`);
  const row = ((data ?? []) as PageRow[])[0];
  return row ? toHospitalPage(row) : null;
}

export async function getHospitalPageIds(offset: number, limit: number): Promise<string[]> {
  await connection();
  const { data, error } = await db().rpc("hospital_page_ids", { p_offset: offset, p_limit: limit });
  if (error) throw new Error(`hospital_page_ids: ${error.message}`);
  return (data ?? []) as string[];
}

type ProductRow = {
  company: string; base_name: string; ingredients: string[]; otc: string | null; class_name: string | null;
  items: ProductGroup["items"]; ee_differs: string[]; total: number; total_items: number;
};

export async function searchProducts(p: { q: string; otc: string | null; pay: string | null; page: number }): Promise<ProductSearchResult> {
  const { data, error } = await db().rpc("search_products", {
    q: p.q, otc_filter: p.otc, pay_filter: p.pay, max_rows: PAGE_SIZE, page_offset: (p.page - 1) * PAGE_SIZE,
  });
  if (error) throw new Error(`search_products: ${error.message}`);
  const rows = (data ?? []) as ProductRow[];
  return {
    total: rows[0]?.total ?? 0,
    totalItems: rows[0]?.total_items ?? 0,
    page: p.page,
    pageSize: PAGE_SIZE,
    items: rows.map((r) => ({
      company: r.company, baseName: r.base_name, ingredients: r.ingredients, otc: r.otc, className: r.class_name,
      items: r.items, eeDiffers: r.ee_differs,
    })),
  };
}
