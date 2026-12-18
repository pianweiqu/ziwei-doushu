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
  const a = summarizeChart(body.chartA);
  const b = summarizeChart(body.chartB);
  const question =
    typeof body.question === 'string' && body.question.trim()
      ? body.question.trim().slice(0, 1000)
      : '请做双人合盘分析：性格契合、感情婚姻、事业财运互助、潜在摩擦与相处建议。';
  const messages = [
    {
      role: 'system',
      content: SYSTEM_PROMPT + '\n\n甲方命盘：\n' + a + '\n\n乙方命盘：\n' + b,
    },
    { role: 'user', content: question },
  ];
  return streamChat(messages);
}
