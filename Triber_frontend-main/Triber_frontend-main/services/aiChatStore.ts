/**
 * Shared AI chat state store with action execution.
 * The AI can return actions that get executed against the backend API.
 * Both the right sidebar AI widget and the full ChatScreen (ai-chat)
 * read/write to this store so messages are continuous across both surfaces.
 */

import { Message, AIAction, AIResponse } from '../types';
import { sendMessageToGemini, addActionResultToHistory } from './geminiService';
import { apiClient } from './apiClient';

type Listener = (messages: Message[], isTyping: boolean) => void;

const initialMessages: Message[] = [
  {
    id: 'ai-intro',
    senderId: 'ai',
    text: "Hello! I'm your Triber AI assistant. I can help you:\n• Create or find events\n• Browse interest groups & find members\n• Search for people & send connections\n• Check in at places\n• View your notifications\n\nWhat would you like to do?",
    timestamp: new Date().toISOString(),
    status: 'read',
  },
];

let messages: Message[] = [...initialMessages];
let isTyping = false;
let pendingAction: { action: AIAction; message: string } | undefined;
let eventFormVisible = false;
let eventFormDefaults: Record<string, any> = {};
const listeners = new Set<Listener>();

// Callbacks that App.tsx registers so the store can refresh UI data after write actions
const dataRefreshCallbacks = new Set<() => void>();

function notify() {
  listeners.forEach((l) => l(messages, isTyping));
}

function addAiMessage(text: string) {
  const msg: Message = {
    id: Date.now().toString() + '-ai-' + Math.random().toString(36).slice(2, 6),
    senderId: 'ai',
    text,
    timestamp: new Date().toISOString(),
    status: 'read',
  };
  messages = [...messages, msg];
}

function triggerDataRefresh() {
  console.log('[aiChatStore] triggerDataRefresh called, callbacks:', dataRefreshCallbacks.size);
  dataRefreshCallbacks.forEach((cb) => { try { cb(); } catch (e) { console.error('[aiChatStore] refresh callback error:', e); } });
}

// ── Action Executor ─────────────────────────────────────────────
async function executeAction(action: AIAction): Promise<string> {
  const { type, params } = action;

  if (!type) return ''; // silently skip malformed actions

  try {
    switch (type) {
      case 'CREATE_EVENT': {
        const body: Record<string, any> = {
          title: params.title,
          description: params.description || '',
          category: params.category || 'Social',
          locationName: params.locationName || 'TBD',
          startTime: params.startTime || new Date(Date.now() + 86400000).toISOString(),
          durationMinutes: params.durationMinutes || 60,
        };
        const event = await apiClient.post<any>('/events', body);
        return `✅ Event "${event.title}" created successfully! (ID: ${event.id})`;
      }

      case 'JOIN_EVENT': {
        await apiClient.post<any>(`/events/${params.eventId}/join`);
        return `✅ You've joined the event!`;
      }

      case 'SEARCH_EVENTS': {
        const query = params.category ? `?category=${encodeURIComponent(params.category)}` : '';
        const events = await apiClient.get<any[]>(`/events${query}`);
        if (!events?.length) return '📭 No events found.';
        const list = events.slice(0, 5).map((e: any) =>
          `• ${e.title} (${e.category}) — ${e.locationName || 'Online'} — ${new Date(e.startTime).toLocaleDateString()}`
        ).join('\n');
        return `📅 Found ${events.length} event(s):\n${list}${events.length > 5 ? `\n...and ${events.length - 5} more` : ''}`;
      }

      case 'FIND_GROUPS': {
        const groups = await apiClient.get<any[]>('/interest-groups');
        if (!groups?.length) return '📭 No interest groups available.';
        const list = groups.map((g: any) => `• ${g.name || g.slug} — ${g.description || ''}`).join('\n');
        return `🏘️ Interest groups:\n${list}`;
      }

      case 'GROUP_MEMBERS': {
        const slug = params.slug;
        const members = await apiClient.get<any[]>(`/interest-groups/${slug}/members`);
        if (!members?.length) return `📭 No members found in the ${slug} group nearby.`;
        const list = members.slice(0, 5).map((m: any) =>
          `• ${m.name || m.email}${m.profession ? ' — ' + m.profession : ''}`
        ).join('\n');
        return `👥 Members in ${slug} group:\n${list}${members.length > 5 ? `\n...and ${members.length - 5} more` : ''}`;
      }

      case 'SEARCH_PEOPLE': {
        const q = params.query;
        const users = await apiClient.get<any[]>(`/users/search?q=${encodeURIComponent(q)}`);
        if (!users?.length) return `📭 No users found for "${q}".`;
        const list = users.slice(0, 5).map((u: any) =>
          `• ${u.name} (${u.profession || 'No profession'})${u.id ? ' [ID: ' + u.id + ']' : ''}`
        ).join('\n');
        return `🔍 Found ${users.length} user(s):\n${list}`;
      }

      case 'SEND_CONNECTION': {
        await apiClient.post<any>(`/users/${params.userId}/connect`);
        return `✅ Connection request sent!`;
      }

      case 'MY_NOTIFICATIONS': {
        const resp = await apiClient.get<any>('/notifications');
        const notifs: any[] = resp?.items ?? resp ?? [];
        if (!notifs.length) return '🔔 No notifications.';
        const list = notifs.map((n: any) => {
          const isRequest = n.type === 'connection_request';
          const name = isRequest ? n.data?.requesterName : n.data?.accepterName;
          const label = isRequest
            ? `${name || 'Someone'} sent you a connection request`
            : `${name || 'Someone'} accepted your connection request`;
          const unread = n.isRead ? '' : ' 🆕';
          const time = n.createdAt ? new Date(n.createdAt).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
          return `• ${label}${unread}${time ? `  (${time})` : ''}`;
        }).join('\n');
        return `🔔 You have ${notifs.length} notification(s):\n${list}`;
      }

      case 'NEARBY_VISITS': {
        const { latitude, longitude } = params;
        const visits = await apiClient.get<any[]>(
          `/visits/nearby?latitude=${latitude}&longitude=${longitude}&radius=5`
        );
        if (!visits?.length) return '📭 No one checked in nearby.';
        const list = visits.slice(0, 5).map((v: any) =>
          `• ${v.user?.name || 'Someone'} at ${v.placeName}`
        ).join('\n');
        return `📍 Nearby check-ins:\n${list}`;
      }

      case 'CHECK_IN': {
        const body: Record<string, any> = {
          placeName: params.placeName,
          latitude: params.latitude || 0,
          longitude: params.longitude || 0,
          category: params.category || 'General',
        };
        const visit = await apiClient.post<any>('/visits/checkin', body);
        return `✅ Checked in at ${visit.placeName || params.placeName}!`;
      }

      default:
        return `⚠️ Unknown action type: ${type}`;
    }
  } catch (err: any) {
    console.error('Action execution error:', err);
    return `❌ Failed: ${err?.message || 'Something went wrong.'}`;
  }
}

export const aiChatStore = {
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    listener(messages, isTyping);
    return () => listeners.delete(listener);
  },

  getMessages(): Message[] {
    return messages;
  },

  getIsTyping(): boolean {
    return isTyping;
  },

  getPendingAction(): { action: AIAction; message: string } | undefined {
    return pendingAction;
  },

  getActionProposal(): { action: AIAction; message: string } | undefined {
    return pendingAction;
  },

  getConversationId(): string | undefined {
    return undefined;
  },

  /** Add a user message and get the AI response, possibly with an action. */
  async sendMessage(text: string, currentUserId: string): Promise<void> {
    const userMsg: Message = {
      id: Date.now().toString(),
      senderId: currentUserId,
      text,
      timestamp: new Date().toISOString(),
      status: 'sent',
    };
    messages = [...messages, userMsg];
    isTyping = true;
    notify();

    try {
      const response: AIResponse = await sendMessageToGemini(text);

      // Always add the AI's conversational message
      addAiMessage(response.message);

      // Determine the action to execute
      let action = (response.action && response.action.type) ? response.action : null;

      // Fallback: if AI returned an actionable intent but forgot the action object, synthesize it
      if (!action) {
        const readOnlyIntents: Record<string, string> = {
          SEARCH_EVENTS: 'SEARCH_EVENTS',
          FIND_GROUPS: 'FIND_GROUPS',
          GROUP_MEMBERS: 'GROUP_MEMBERS',
          SEARCH_PEOPLE: 'SEARCH_PEOPLE',
          MY_NOTIFICATIONS: 'MY_NOTIFICATIONS',
          NEARBY_VISITS: 'NEARBY_VISITS',
        };
        const writeIntents: Record<string, string> = {
          CREATE_EVENT: 'CREATE_EVENT',
          JOIN_EVENT: 'JOIN_EVENT',
          SEND_CONNECTION: 'SEND_CONNECTION',
          CHECK_IN: 'CHECK_IN',
        };
        const intent = response.intent;
        if (intent && readOnlyIntents[intent]) {
          action = { type: readOnlyIntents[intent] as any, params: response.action?.params || {} };
        } else if (intent && writeIntents[intent]) {
          action = { type: writeIntents[intent] as any, params: response.action?.params || {} };
          response.action_required = true;
        }
      }

      if (action) {
        if (action.type === 'CREATE_EVENT') {
          // Show inline form instead of confirm/decline
          eventFormDefaults = action.params || {};
          eventFormVisible = true;
        } else if (response.action_required) {
          // Other write actions — store as pending for confirm/decline
          pendingAction = { action, message: response.message };
          addAiMessage(`⚡ I'd like to perform: **${action.type}**\nPlease confirm or decline above.`);
        } else {
          // Read-only action — execute immediately
          isTyping = true;
          notify();
          const result = await executeAction(action);
          addActionResultToHistory(result);
          addAiMessage(result);
        }
      }

      // Update suggestions (handled by UI reading response)
      if (response.suggested_actions?.length) {
        // Store last suggestions for UI
        (aiChatStore as any)._lastSuggestions = response.suggested_actions;
      }
    } catch {
      addAiMessage('Sorry, I had a problem. Please try again.');
    } finally {
      isTyping = false;
      notify();
    }
  },

  getLastSuggestions(): string[] {
    return (aiChatStore as any)._lastSuggestions || ['Find events', 'Interest groups', 'Search people', 'My notifications'];
  },

  /** Register a callback to refresh app data (events, visits, etc.) after write actions */
  onDataRefresh(cb: () => void): () => void {
    dataRefreshCallbacks.add(cb);
    return () => dataRefreshCallbacks.delete(cb);
  },

  async approveAction(): Promise<void> {
    if (!pendingAction) return;
    const action = pendingAction.action;
    pendingAction = undefined;

    isTyping = true;
    notify();

    try {
      const result = await executeAction(action);
      addActionResultToHistory(result);
      addAiMessage(result);
      triggerDataRefresh();
    } catch {
      addAiMessage('❌ Failed to execute the action.');
    } finally {
      isTyping = false;
      notify();
    }
  },

  async declineAction(): Promise<void> {
    pendingAction = undefined;
    addAiMessage("Okay, I won't do that. What would you like to do instead?");
    notify();
  },

  // ── Event Form ─────────────────────────────────────────────
  isEventFormVisible(): boolean {
    return eventFormVisible;
  },

  getEventFormDefaults(): Record<string, any> {
    return eventFormDefaults;
  },

  hideEventForm(): void {
    eventFormVisible = false;
    eventFormDefaults = {};
    addAiMessage("No problem! Let me know if you'd like to do something else.");
    notify();
  },

  async submitEventForm(data: Record<string, any>, imageFile?: File): Promise<void> {
    eventFormVisible = false;
    eventFormDefaults = {};
    isTyping = true;
    notify();

    try {
      const event = await apiClient.post<any>('/events', data);
      if (imageFile && event?.id) {
        const form = new FormData();
        form.append('image', imageFile);
        await apiClient.upload(`/events/${event.id}/image`, form);
      }
      addActionResultToHistory(`Event "${event.title}" created (ID: ${event.id})`);
      addAiMessage(`✅ Event "${event.title}" created successfully!`);
      triggerDataRefresh();
    } catch (err: any) {
      addAiMessage(`❌ Failed to create event: ${err?.message || 'Something went wrong.'}`);
    } finally {
      isTyping = false;
      notify();
    }
  },
};
