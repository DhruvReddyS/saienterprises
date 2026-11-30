import { useCallback, useEffect, useState } from 'react';
import type { MachineCard } from '@/lib/chatbotEngine';

/* The enquiry list Agent Sai builds with the visitor. Kept in localStorage so
   it survives page changes and a return visit, and handed to the contact form
   as URL params when the visitor is ready. */

const KEY = 'agent-sai-enquiry-v1';
const MAX = 12;
const CHANGE = 'agent-sai:enquiry-change';

const read = (): MachineCard[] => {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((item) => item && typeof item.id === 'string' && typeof item.name === 'string').slice(0, MAX) : [];
  } catch {
    return [];
  }
};

const write = (items: MachineCard[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(items.slice(0, MAX)));
  } catch {
    /* storage full or blocked: the list still works for this page view */
  }
  window.dispatchEvent(new Event(CHANGE));
};

export const useEnquiryList = () => {
  const [items, setItems] = useState<MachineCard[]>(read);

  useEffect(() => {
    const sync = () => setItems(read());
    window.addEventListener(CHANGE, sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener(CHANGE, sync); window.removeEventListener('storage', sync); };
  }, []);

  const has = useCallback((id: string) => items.some((item) => item.id === id), [items]);
  const toggle = useCallback((card: MachineCard) => {
    const current = read();
    write(current.some((item) => item.id === card.id)
      ? current.filter((item) => item.id !== card.id)
      : [...current, { ...card, tag: undefined }]);
  }, []);
  const remove = useCallback((id: string) => write(read().filter((item) => item.id !== id)), []);
  const clear = useCallback(() => write([]), []);

  return { items, has, toggle, remove, clear };
};

export const buildEnquiryUrl = (items: MachineCard[], context?: string) => {
  const params = new URLSearchParams();
  items.forEach((item) => params.append('machine', item.name));
  [...new Set(items.map((item) => item.categoryName))].forEach((category) => params.append('category', category));
  const names = items.map((item) => item.name).join(', ');
  params.set('message', `I'd like details on: ${names}.${context ? ` My setup: ${context}.` : ''} Please share suitable configuration, availability, installation and pricing.`);
  return `/contact?${params.toString()}`;
};

/** Called once an enquiry is actually sent, so the list starts fresh. */
export const clearEnquiryList = () => write([]);
