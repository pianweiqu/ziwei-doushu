'use client';
import { useEffect, useState } from 'react';
import BirthForm from '@/components/BirthForm';
import ChartBoard from '@/components/ChartBoard';
import InsightPanel from '@/components/InsightPanel';
import { generateChart } from '@/lib/ziwei/algorithm';
import type { BirthInfo, ZiweiChart, Palace } from '@/lib/ziwei/types';

interface SavedProfile { id: string; label: string; info: BirthInfo; savedAt: number; }
const KEY = 'ziwei-saved-profiles';
const SHICHEN = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];

function loadProfiles(): SavedProfile[] {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
}

export default function ChartPage() {
  const [chart, setChart] = useState<ZiweiChart | null>(null);
  const [selectedPalace, setSelectedPalace] = useState<Palace | null>(null);
  const [profiles, setProfiles] = useState<SavedProfile[]>([]);
  const [current, setCurrent] = useState<BirthInfo | null>(null);

  useEffect(() => { setProfiles(loadProfiles()); }, []);

  const open = (info: BirthInfo) => { setCurrent(info); setChart(generateChart(info)); setSelectedPalace(null); };

  const save = () => {
    if (!current) return;
    const label = current.name?.trim() || `${current.year}-${current.month}-${current.day} ${SHICHEN[current.hour]}时 ${current.gender === 'male' ? '男' : '女'}`;
    const item: SavedProfile = { id: `${current.year}-${current.month}-${current.day}-${current.hour}-${current.gender}-${label}`, label, info: current, savedAt: Date.now() };
    const next = [item, ...profiles.filter(p => p.id !== item.id)].slice(0, 20);
    setProfiles(next);
    localStorage.setItem(KEY, JSON.stringify(next));
    alert('命盘已保存，下次打开本页可直接点开。');
  };

  const remove = (id: string) => {
    const next = profiles.filter(p => p.id !== id);
    setProfiles(next);
    localStorage.setItem(KEY, JSON.stringify(next));
  };

  if (!chart) {
    return (
      <main style={{ maxWidth: 720, margin: '0 auto', padding: '48px 20px' }}>
        <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 8 }}>紫微斗数排盘</h1>
        <p style={{ color: '#888', marginBottom: 24, fontSize: 14, lineHeight: 1.7 }}>
          输入出生年月日时，即时生成命盘，AI 按倪海厦体系深度解读命格、感情、事业、财运、健康与性格。
        </p>
        {profiles.length > 0 && (
          <div style={{ marginBottom: 24 }}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>已保存的命盘</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {profiles.map(p => (
                <span key={p.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, border: '1px solid #555', borderRadius: 999, padding: '5px 6px 5px 12px', fontSize: 13 }}>
                  <button type="button" onClick={() => open(p.info)} style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: 13 }}>{p.label}</button>
                  <button type="button" aria-label="删除" onClick={() => remove(p.id)} style={{ background: 'none', border: 'none', color: '#999', cursor: 'pointer', fontSize: 13 }}>×</button>
                </span>
              ))}
            </div>
          </div>
        )}
        <BirthForm onSubmit={open} />
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 1280, margin: '0 auto', padding: '24px 16px' }}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        <button type="button" onClick={() => { setChart(null); setSelectedPalace(null); }}
          style={{ padding: '6px 14px', cursor: 'pointer', border: '1px solid #ccc', borderRadius: 8, background: 'transparent' }}>
          ← 重新起盘
        </button>
        <button type="button" onClick={save}
          style={{ padding: '6px 14px', cursor: 'pointer', border: '1px solid rgba(212,168,67,0.5)', borderRadius: 8, background: 'rgba(212,168,67,0.12)', color: '#d4a843' }}>
          保存此命盘
        </button>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]" style={{ gap: 20, alignItems: 'start' }}>
        <ChartBoard chart={chart} onPalaceSelect={setSelectedPalace} />
        <InsightPanel chart={chart} selectedPalace={selectedPalace} />
      </div>
    </main>
  );
}
