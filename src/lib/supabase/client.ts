"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getSupabasePublicConfig,
  requireSupabasePublicConfig,
} from "@/lib/supabase/env";

let cachedBrowserClient: SupabaseClient | null = null;

export function getOptionalSupabaseBrowserClient(): SupabaseClient | null {
  const config = getSupabasePublicConfig();
  if (!config) return null;

  if (!cachedBrowserClient) {
    cachedBrowserClient = createBrowserClient(config.url, config.anonKey);
  }
  return cachedBrowserClient;
}

export function getSupabaseBrowserClient(): SupabaseClient {
  const config = requireSupabasePublicConfig();
  if (!cachedBrowserClient) {
    cachedBrowserClient = createBrowserClient(config.url, config.anonKey);
  }
  return cachedBrowserClient;
}
