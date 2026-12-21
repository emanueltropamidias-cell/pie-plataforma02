// Cloudflare (21/12/2026): o ManuFlow saiu da Vercel, que pausou a conta por
// estourar o plano gratuito. As páginas guardadas (candidato, sitemaps) ficam
// no KV `manuflow-cache`. A conta Cloudflare ainda não tem o R2 ligado; quando
// tiver, trocar pelo r2-incremental-cache, que não tem o teto de 1.000
// gravações por dia do KV gratuito.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import kvIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/kv-incremental-cache";

export default defineCloudflareConfig({
  incrementalCache: kvIncrementalCache,
});
