import { useEffect, useState } from 'react';
import { AGENT_SAI_EVENT, type AgentSaiInteraction } from '@/lib/agentSaiEvents';

/* Machines the visitor opened recently, newest first. Fed by the same
   events the machinery page already emits for Agent Sai. */

const KEY = 'sai-recent-machines-v1';
const MAX = 6;
const CHANGE = 'sai:recent-change';

const read = (): string[] => {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string').slice(0, MAX) : [];
  } catch {
    return [];
  }
};

const remember = (id: string) => {
  const next = [id, ...read().filter((item) => item !== id)].slice(0, MAX);
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage blocked */ }
  window.dispatchEvent(new Event(CHANGE));
};

let listening = false;
const listen = () => {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  window.addEventListener(AGENT_SAI_EVENT, (event) => {
    const detail = (event as CustomEvent<AgentSaiInteraction>).detail;
    if (detail?.type === 'machine-preview') remember(detail.machine.id);
  });
};

export const useRecentMachines = () => {
  const [ids, setIds] = useState<string[]>(read);
  useEffect(() => {
    listen();
    const sync = () => setIds(read());
    window.addEventListener(CHANGE, sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener(CHANGE, sync); window.removeEventListener('storage', sync); };
  }, []);
  return ids;
};
