// 简单的单实例内存限流：挡脚本刷量，保护免费模型额度。
// 注意：Vercel 多实例时每个实例独立计数，只能减速、不能精确封顶；
// 个人/朋友小范围使用足够，公开推广时应换成 Upstash Redis 等共享计数。
const WINDOW_MS = 60 * 60 * 1000; // 1 小时
const MAX_PER_WINDOW = 20; // 每 IP 每小时最多 20 次 AI 解读（解读+合盘合计）

const hits = new Map<string, number[]>();

export function checkRateLimit(req: Request): Response | null {
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'unknown';
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    return new Response(
      `data: ${JSON.stringify({ delta: { text: '请求太频繁了，请过一会儿再试（每小时最多 20 次解读）。' } })}\n\ndata: [DONE]\n\n`,
      { headers: { 'Content-Type': 'text/event-stream; charset=utf-8' } },
    );
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) {
    for (const [k, v] of hits) {
      if (v.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
    }
  }
  return null;
}
