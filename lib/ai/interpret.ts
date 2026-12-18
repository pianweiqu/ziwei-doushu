// AI 解读后端（自建）：OpenAI 兼容接口，默认使用免费的 Pollinations 匿名通道。
// 可通过环境变量切换到任意 OpenAI 兼容服务（Agnes / OpenRouter / Meta Model API 等）：
//   AI_BASE_URL  例 https://gen.pollinations.ai/v1
//   AI_API_KEY   无需密钥的服务可留空
//   AI_MODEL     例 openai

const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];

type AnyObj = Record<string, any>;

export function summarizeChart(chart: AnyObj): string {
  if (!chart || typeof chart !== 'object') return '（无命盘数据）';
  const lines: string[] = [];
  const b = chart.birthInfo ?? {};
  const l = chart.lunarInfo ?? {};
  lines.push(
    `命主：${b.gender === 'female' ? '女' : '男'}，阳历 ${b.year}-${b.month}-${b.day} ${BRANCHES[b.hour] ?? ''}时` +
      `，农历 ${l.lunarYear}年${l.isLeapMonth ? '闰' : ''}${Math.abs(l.lunarMonth ?? 0)}月${l.lunarDay}日` +
      `，${chart.wuxingJuName ?? ''}，当前虚岁约 ${chart.currentAge ?? '未知'}`,
  );
  if (Array.isArray(l.fourPillars)) lines.push(`四柱：${l.fourPillars.join(' ')}`);
  if (chart.mingZhu) lines.push(`命主星：${chart.mingZhu}${chart.shenZhu ? `，身主星：${chart.shenZhu}` : ''}`);

  for (const p of chart.palaces ?? []) {
    const stars = (p.stars ?? [])
      .map((s: AnyObj) => `${s.name}${s.brightnessRaw ? `(${s.brightnessRaw})` : ''}${s.siHua ? `化${s.siHua}` : ''}`)
      .join('、');
    const marks = [
      p.isMingGong ? '命宫' : '',
      p.isShenGong ? '身宫' : '',
      p.isCurrentDaXian ? '当前大限' : '',
      p.daXianAge ? `大限${p.daXianAge[0]}-${p.daXianAge[1]}岁` : '',
      p.isEmpty ? `空宫借${p.borrowedFromName ?? '对宫'}` : '',
      ...(p.selfSihua ?? []).map((m: AnyObj) => `自化${m.siHua}(${m.starName})`),
    ].filter(Boolean).join('，');
    lines.push(
      `${STEMS[p.stem] ?? ''}${BRANCHES[p.branch] ?? ''} ${p.name}：${stars || '无星'}${marks ? ` [${marks}]` : ''}`,
    );
  }

  const dx = (chart.daXians ?? [])[chart.currentDaXianIndex ?? -1];
  if (dx) {
    const sh = dx.siHua
      ? `，大限四化：${dx.siHua.lu}化禄、${dx.siHua.quan}化权、${dx.siHua.ke}化科、${dx.siHua.ji}化忌`
      : '';
    lines.push(`当前大限：${dx.startAge}-${dx.endAge}岁，行${dx.palaceName}${sh}`);
  }
  return lines.join('\n');
}

export const SYSTEM_PROMPT = `你是紫微斗数解读师，遵循倪海厦《天纪》体系：重四化飞星、三方四正、宫干自化，断语务实、重人事对应，少谈玄虚。
规则：
1. 只能依据用户提供的命盘数据解读，不得编造盘中不存在的星曜、宫位或四化；引用星曜时必须与盘面一致。
2. 先给结论，再给依据（哪颗星、哪个宫、什么四化），最后给可操作建议。
3. 语气平实克制，不恐吓、不打包票；涉及健康只谈养生提醒并建议就医，涉及投资只谈风险意识。
4. 用简体中文回答，结构清晰，篇幅适中。`;

export async function streamChat(
  messages: { role: string; content: string }[],
): Promise<Response> {
  const base = (process.env.AI_BASE_URL || 'https://gen.pollinations.ai/v1').replace(/\/$/, '');
  const model = process.env.AI_MODEL || 'openai';
  const key = process.env.AI_API_KEY || '';

  const upstream = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(key ? { Authorization: `Bearer ${key}` } : {}),
    },
    body: JSON.stringify({ model, messages, stream: true, temperature: 0.7, max_tokens: 1500 }),
  });

  if (!upstream.ok || !upstream.body) {
    const text = await upstream.text().catch(() => '');
    return new Response(
      `data: ${JSON.stringify({ delta: { text: `AI 服务暂时不可用（${upstream.status}），请稍后重试。${text.slice(0, 120)}` } })}\n\ndata: [DONE]\n\n`,
      { headers: { 'Content-Type': 'text/event-stream; charset=utf-8' } },
    );
  }

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = '';

  const stream = new ReadableStream({
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) {
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        controller.close();
        return;
      }
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const data = trimmed.slice(5).trim();
        if (data === '[DONE]') continue;
        try {
          const parsed = JSON.parse(data);
          const text =
            parsed.choices?.[0]?.delta?.content ??
            parsed.choices?.[0]?.message?.content ??
            '';
          if (text) {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ delta: { text } })}\n\n`),
            );
          }
        } catch {
        }
      }
    },
    cancel() {
      reader.cancel().catch(() => {});
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}
