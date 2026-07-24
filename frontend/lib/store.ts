import { create } from "zustand";

export interface Conversation {
  id: string;
  contact_id: string;
  status: string;
  mode: string;
  current_intent: string | null;
  phone?: string;
  contact_name?: string;
  last_message?: string;
  last_message_at?: string;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  direction: string;
  sender: string;
  body: string;
  language?: string;
  confidence?: number;
  created_at: string;
}

interface AppState {
  conversations: Conversation[];
  selectedConversation: string | null;
  messages: Message[];
  setConversations: (convs: Conversation[]) => void;
  selectConversation: (id: string | null) => void;
  setMessages: (msgs: Message[]) => void;
  addMessage: (msg: Message) => void;
}

export const useStore = create<AppState>((set) => ({
  conversations: [],
  selectedConversation: null,
  messages: [],
  setConversations: (conversations) => set({ conversations }),
  selectConversation: (selectedConversation) => set({ selectedConversation }),
  setMessages: (messages) => set({ messages }),
  addMessage: (msg) => set((s) => ({ messages: [...s.messages, msg] })),
}));
