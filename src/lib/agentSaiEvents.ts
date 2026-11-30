export type AgentMachine = {
  id: string;
  name: string;
  categoryName: string;
  categorySlug: string;
  description: string;
};

export type AgentSaiInteraction =
  | { type: 'machine-leave' }
  | { type: 'machine-hover' | 'machine-preview' | 'machine-ask'; machine: AgentMachine }
  | { type: 'category'; category: string; categorySlug: string; count: number }
  | { type: 'search-empty'; query: string }
  | { type: 'preview-closed'; machine: AgentMachine };

export const AGENT_SAI_EVENT = 'agent-sai:interaction';

export const emitAgentSaiInteraction = (detail: AgentSaiInteraction) => {
  window.dispatchEvent(new CustomEvent<AgentSaiInteraction>(AGENT_SAI_EVENT, { detail }));
};
