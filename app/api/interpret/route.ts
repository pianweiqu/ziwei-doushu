import { summarizeChart, streamChat, SYSTEM_PROMPT } from '@/lib/ai/interpret';
import { checkRateLimit } from '@/lib/ai/rate-limit';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function POST(req: Request) {
  const limited = checkRateLimit(req);
  if (limited) return limited;
  let body: any;
  try {
    body = await req.json();
  } catch {
    return new Response('bad request', { status: 400 });
  }
  const chartText = summarizeChart(body.chart);
  const history = Array.isArray(body.messages) ? body.messages.slice(-8) : [];
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT + '\n\n命盘数据：\n' + chartText },
    ...history
      .filter((m: any) => m && typeof m.content === 'string')
      .map((m: any) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: String(m.content).slice(0, 1000),
      })),
  ];
  if (messages.length === 1) {
    messages.push({ role: 'user', content: '请解读我的整体命格。' });
  }
  return streamChat(messages);
}
