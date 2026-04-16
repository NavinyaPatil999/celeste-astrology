import { io, Socket } from 'socket.io-client';
import { Chat, Message, Post, User } from '../types';
import { apiClient } from './apiClient';
import { webAuthService } from './authService';

const SOCKET_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';
const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type ChatListener = (chats: Chat[]) => void;
type MessageListener = (chatId: string, messages: Message[]) => void;
type TypingListener = (chatId: string, isTyping: boolean) => void;
type NotificationListener = (notification: any) => void;
type NotificationPage<T = any> = {
  items: T[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
};

class ChatService {
  private socket: Socket | null = null;
  private chats: Chat[] = [];
  private messages: Record<string, Message[]> = {};
  private posts: Record<string, Post[]> = {};
  private chatListeners: ChatListener[] = [];
  private messageListeners: MessageListener[] = [];
  private typingListeners: TypingListener[] = [];
  private notificationListeners: NotificationListener[] = [];
  private joinedChatIds: Set<string> = new Set();
  public typingStatus: Record<string, boolean> = {};
  private currentUserId: string | null = null;
  private lastRefreshTime = 0;
  private readonly REFRESH_COOLDOWN_MS = 20_000; // minimum 20s between fetches
  private refreshInFlight = false;
  private isRefreshingSocketToken = false;

  // ─── Socket Lifecycle ──────────────────────────────────────────────────────

  connect(userId: string) {
    if (this.socket?.connected) return;
    this.currentUserId = userId;
    this.socket = io(SOCKET_URL, {
      auth: (cb) => cb({ token: webAuthService.getToken() }),
      transports: ['websocket', 'polling'],
    });
    this.socket.on('connect', () => {
      console.log('[ChatService] Socket connected:', this.socket?.id);
      this.joinedChatIds.forEach(id => this.socket?.emit('join-chat', { chatId: id }));
    });
    this.socket.on('new-message', (message: any) => {
      const chatId = message.chatId as string;
      if (!chatId) return;
      const msg = this.normaliseMessage(message);
      if (!this.messages[chatId]) this.messages[chatId] = [];

      // Replace the optimistic placeholder (same text + same sender) with the
      // server-confirmed message (which has a real UUID). Without this, both the
      // optimistic entry and the echoed server entry would show up as duplicates.
      const optIdx = this.messages[chatId].findIndex(
        m => m.id.startsWith('opt_') && m.text === msg.text && m.senderId === msg.senderId,
      );
      if (optIdx > -1) {
        this.messages[chatId].splice(optIdx, 1, msg); // replace in-place
      } else if (!this.messages[chatId].some(m => m.id === msg.id)) {
        this.messages[chatId].push(msg);
      }

      this.notifyMessages(chatId);
      this.updateChatLastMessage(chatId, msg.text, msg.timestamp);
    });
    this.socket.on('user-typing', ({ chatId, userId, isTyping }: { chatId: string; userId: string; isTyping: boolean }) => {
      if (userId === this.currentUserId) return;
      this.typingStatus[chatId] = isTyping;
      this.typingListeners.forEach(l => l(chatId, isTyping));
    });
    this.socket.on('disconnect', async (reason: string) => {
      console.log('[ChatService] Socket disconnected:', reason);
      // Server-initiated disconnects almost always mean an expired/invalid token.
      // Refresh it so the next connect attempt succeeds.
      if (reason === 'io server disconnect') {
        await this.refreshSocketToken();
      }
    });
    this.socket.on('connect_error', async (err: Error) => {
      console.warn('[ChatService] Socket connection error:', err.message);
      // Guard: only one refresh attempt at a time (socket.io retries with backoff).
      await this.refreshSocketToken();
    });
    // Server explicitly tells us our token expired before disconnecting
    this.socket.on('auth:error', async ({ code }: { code: string }) => {
      if (code === 'TOKEN_EXPIRED') await this.refreshSocketToken();
    });
    // Notification events
    this.socket.on('new-notification', (notif: any) => {
      this.notificationListeners.forEach(l => l(notif));
    });
    this.socket.on('chat:new-message', ({ chatId }: { chatId: string }) => {
      if (!chatId) return;
      this.refreshChats(true).catch(() => {});
    });
  }

  disconnect() {
    this.socket?.disconnect();
    this.socket = null;
    this.joinedChatIds.clear();
  }

  /**
   * Attempt to refresh the access token once. On success the socket.io auth
   * callback will automatically pick up the new token from localStorage on the
   * next reconnect attempt. If refresh fails we force a full logout.
   */
  private async refreshSocketToken(): Promise<void> {
    if (this.isRefreshingSocketToken) return;
    this.isRefreshingSocketToken = true;
    try {
      const newToken = await webAuthService.refreshToken();
      if (!newToken) {
        // Refresh token is also gone — log the user out
        window.dispatchEvent(new Event('auth:logout'));
        return;
      }
      // Token is now updated in localStorage; the auth callback reads it on
      // the next reconnect attempt. For server-initiated disconnects socket.io
      // won't auto-reconnect, so we trigger it manually.
      this.socket?.connect();
    } finally {
      this.isRefreshingSocketToken = false;
    }
  }

  private joinSocketRoom(chatId: string) {
    if (!this.joinedChatIds.has(chatId)) {
      this.joinedChatIds.add(chatId);
      this.socket?.emit('join-chat', { chatId });
    }
  }

  // ─── Normalisers ───────────────────────────────────────────────────────────

  private normaliseMessage(raw: any): Message {
    return {
      id: raw.id ?? String(Date.now()),
      senderId: raw.senderId ?? raw.sender_id ?? 'unknown',
      text: raw.text ?? raw.content ?? '',
      timestamp: raw.createdAt ?? raw.timestamp ?? new Date().toISOString(),
      status: raw.status ?? 'sent',
    };
  }

  private normaliseChat(raw: any): Chat {
    let name = raw.name ?? 'Unknown';
    let avatar = raw.avatar ?? `https://picsum.photos/seed/${raw.id}/200`;
    let otherUserId: string | undefined;

    // For direct chats, derive display name & avatar from the other member
    if (raw.type === 'direct' && Array.isArray(raw.members) && this.currentUserId) {
      const otherMember = raw.members.find(
        (m: any) => m.userId !== this.currentUserId && m.user?.id !== this.currentUserId,
      );
      if (otherMember) {
        otherUserId = otherMember.userId ?? otherMember.user?.id;
        if (otherMember.user) {
          name = otherMember.user.name ?? name;
          avatar = otherMember.user.avatar ?? `https://picsum.photos/seed/${otherUserId}/200`;
        }
      }
    }

    return {
      id: raw.id,
      name,
      lastMessage: raw.lastMessage ?? raw.last_message ?? '',
      timestamp: raw.updatedAt ?? raw.timestamp ?? new Date().toISOString(),
      unread: raw.unread ?? 0,
      type: raw.type ?? 'group',
      avatar,
      description: raw.description,
      otherUserId,
    };
  }

  private normalisePost(raw: any, groupId: string): Post {
    const author: User = raw.author
      ? {
          id: raw.author.id,
          name: raw.author.name,
          avatar: raw.author.avatar ?? `https://picsum.photos/seed/${raw.author.id}/200`,
          bio: raw.author.bio ?? '',
          interests: raw.author.interests ? Object.keys(raw.author.interests) : [],
        }
      : { id: 'unknown', name: 'Unknown', avatar: '', bio: '', interests: [] };
    return {
      id: raw.id,
      groupId: raw.groupId ?? groupId,
      author,
      content: raw.content,
      timestamp: raw.createdAt ?? raw.timestamp ?? new Date().toISOString(),
      likes: raw.likesCount ?? raw.likes ?? 0,
      comments: raw.comments ?? [],
      isLikedByMe: raw.isLikedByMe ?? false,
    };
  }

  private updateChatLastMessage(chatId: string, text: string, timestamp: string) {
    const idx = this.chats.findIndex(c => c.id === chatId);
    if (idx > -1) {
      this.chats[idx] = { ...this.chats[idx], lastMessage: text, timestamp };
      this.notifyChats();
    }
  }

  private notifyChats() {
    const sorted = [...this.chats].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );
    this.chatListeners.forEach(l => l(sorted));
  }

  private notifyMessages(chatId: string) {
    this.messageListeners.forEach(l => l(chatId, this.messages[chatId] ?? []));
  }

  // ─── Chat List ─────────────────────────────────────────────────────────────

  subscribeChats(listener: ChatListener) {
    this.chatListeners.push(listener);
    // Always deliver whatever we have cached right away (no flicker)
    listener([...this.chats]);
    // Only hit the network if the cache is stale and no request is already in flight
    const isStale = Date.now() - this.lastRefreshTime >= this.REFRESH_COOLDOWN_MS;
    if (isStale && !this.refreshInFlight) {
      this.refreshChats();
    }
    return () => {
      this.chatListeners = this.chatListeners.filter(l => l !== listener);
    };
  }

  async refreshChats(force = false) {
    const now = Date.now();
    if (!force && now - this.lastRefreshTime < this.REFRESH_COOLDOWN_MS) return;
    if (this.refreshInFlight) return;
    this.refreshInFlight = true;
    this.lastRefreshTime = now;
    try {
      const raw = await apiClient.get<any[]>('/chats');
      const seen = new Set<string>();
      const deduped: Chat[] = [];
      for (const r of raw) {
        const c = this.normaliseChat(r);
        // Deduplicate direct chats by the other user's ID
        const key = c.type === 'direct' && c.otherUserId ? `direct_${c.otherUserId}` : c.id;
        if (!seen.has(key)) {
          seen.add(key);
          deduped.push(c);
        }
      }
      this.chats = deduped;
      this.notifyChats();
    } catch (err) {
      console.warn('[ChatService] Failed to load chats:', err);
    } finally {
      this.refreshInFlight = false;
    }
  }

  getChat(chatId: string): Chat | undefined {
    return this.chats.find(c => c.id === chatId);
  }

  // ─── Messages ──────────────────────────────────────────────────────────────

  subscribeMessages(chatId: string, listener: MessageListener) {
    this.messageListeners.push(listener);
    this.joinSocketRoom(chatId);
    listener(chatId, this.messages[chatId] ?? []);
    this.loadMessages(chatId).then(() => listener(chatId, this.messages[chatId] ?? []));
    return () => {
      this.messageListeners = this.messageListeners.filter(l => l !== listener);
    };
  }

  private async loadMessages(chatId: string) {
    try {
      const raw = await apiClient.get<any[]>(`/chats/${chatId}/messages`);
      this.messages[chatId] = raw.map(m => this.normaliseMessage(m));
      this.notifyMessages(chatId);
    } catch (err) {
      console.warn('[ChatService] Failed to load messages for', chatId, ':', err);
    }
  }

  sendMessage(chatId: string, text: string) {
    const optimistic: Message = {
      id: `opt_${Date.now()}`,
      senderId: this.currentUserId ?? 'me',
      text,
      timestamp: new Date().toISOString(),
      status: 'sent',
    };
    if (!this.messages[chatId]) this.messages[chatId] = [];
    this.messages[chatId].push(optimistic);
    this.updateChatLastMessage(chatId, text, optimistic.timestamp);
    this.notifyMessages(chatId);

    if (this.socket?.connected) {
      this.socket.emit('send-message', { chatId, text });
    } else {
      apiClient.post(`/chats/${chatId}/messages`, { text }).catch(err =>
        console.warn('[ChatService] REST send fallback failed:', err),
      );
    }
  }

  // ─── Typing ────────────────────────────────────────────────────────────────

  subscribeTyping(chatId: string, listener: TypingListener) {
    this.typingListeners.push(listener);
    listener(chatId, this.typingStatus[chatId] ?? false);
    return () => {
      this.typingListeners = this.typingListeners.filter(l => l !== listener);
    };
  }

  sendTyping(chatId: string, isTyping: boolean) {
    this.socket?.emit('typing', { chatId, isTyping });
  }

  markAsRead(chatId: string) {
    const idx = this.chats.findIndex(c => c.id === chatId);
    if (idx > -1 && this.chats[idx].unread > 0) {
      this.chats[idx] = { ...this.chats[idx], unread: 0 };
      this.notifyChats();
    }
    apiClient.put(`/chats/${chatId}/read`).catch(() => {});
  }

  // ─── Create Chats ──────────────────────────────────────────────────────────

  async startDirectChat(user: User): Promise<string> {
    const isRealUserId = UUID_V4_REGEX.test(user.id);

    // Check local cache first by the other user's ID
    const existing = this.chats.find(
      c => c.type === 'direct' && c.otherUserId === user.id,
    );
    if (existing) return existing.id;

    // For demo/mock users, keep it local-only and skip backend UUID endpoints.
    if (!isRealUserId) {
      const tempId = `tmp_${user.id}`;
      const existingTemp = this.chats.find(c => c.id === tempId);
      if (existingTemp) return tempId;
      const temp: Chat = {
        id: tempId,
        name: user.name,
        avatar: user.avatar ?? `https://picsum.photos/seed/${user.id}/200`,
        type: 'direct',
        lastMessage: '',
        timestamp: new Date().toISOString(),
        unread: 0,
        otherUserId: user.id,
      };
      this.chats.unshift(temp);
      this.notifyChats();
      return temp.id;
    }

    try {
      const created = await apiClient.post<any>('/chats/direct', { userId: user.id });
      // Build the normalised chat but override name/avatar with known user data
      const chat: Chat = {
        id: created.id,
        name: user.name,
        avatar: user.avatar ?? `https://picsum.photos/seed/${user.id}/200`,
        type: 'direct',
        lastMessage: created.lastMessage ?? '',
        timestamp: created.updatedAt ?? new Date().toISOString(),
        unread: 0,
        otherUserId: user.id,
      };
      const idx = this.chats.findIndex(c => c.id === chat.id);
      if (idx === -1) {
        this.chats.unshift(chat);
      } else {
        this.chats[idx] = { ...this.chats[idx], ...chat };
      }
      this.notifyChats();
      return chat.id;
    } catch {
      // Fallback: create a temporary local-only chat entry
      const tempId = `tmp_${user.id}`;
      const existingTemp = this.chats.find(c => c.id === tempId);
      if (existingTemp) return tempId;
      const temp: Chat = {
        id: tempId,
        name: user.name,
        avatar: user.avatar ?? `https://picsum.photos/seed/${user.id}/200`,
        type: 'direct',
        lastMessage: '',
        timestamp: new Date().toISOString(),
        unread: 0,
        otherUserId: user.id,
      };
      this.chats.unshift(temp);
      this.notifyChats();
      return temp.id;
    }
  }

  async createGroup(name: string, description: string): Promise<string> {
    try {
      const created = await apiClient.post<any>('/chats', { type: 'group', name, description });
      const chat = this.normaliseChat(created);
      this.chats.unshift(chat);
      this.notifyChats();
      return chat.id;
    } catch {
      const temp: Chat = {
        id: `grp_${Date.now()}`, name, avatar: `https://picsum.photos/seed/${name}/200`,
        type: 'group', lastMessage: 'Community created', timestamp: new Date().toISOString(),
        unread: 0, description,
      };
      this.chats.unshift(temp);
      this.notifyChats();
      return temp.id;
    }
  }

  // ─── Group Posts ───────────────────────────────────────────────────────────

  getPosts(groupId: string): Post[] {
    return this.posts[groupId] ?? [];
  }

  async loadPosts(groupId: string): Promise<Post[]> {
    try {
      const raw = await apiClient.get<any[]>(`/groups/${groupId}/posts`);
      this.posts[groupId] = raw.map(p => this.normalisePost(p, groupId));
    } catch (err) {
      console.warn('[ChatService] Failed to load posts for group', groupId, ':', err);
      if (!this.posts[groupId]) this.posts[groupId] = [];
    }
    return this.posts[groupId];
  }

  async addPost(groupId: string, content: string): Promise<Post[]> {
    try {
      const raw = await apiClient.post<any>(`/groups/${groupId}/posts`, { content });
      const post = this.normalisePost(raw, groupId);
      if (!this.posts[groupId]) this.posts[groupId] = [];
      this.posts[groupId].unshift(post);
      this.updateChatLastMessage(groupId, `You posted: ${content.substring(0, 20)}...`, post.timestamp);
    } catch {
      const currentUser = webAuthService.getUser();
      const optimistic: Post = {
        id: `opt_${Date.now()}`, groupId,
        author: { id: currentUser?.id ?? 'me', name: currentUser?.name ?? 'You', avatar: currentUser?.avatar ?? '', bio: '', interests: [] },
        content, timestamp: new Date().toISOString(), likes: 0, comments: [], isLikedByMe: false,
      };
      if (!this.posts[groupId]) this.posts[groupId] = [];
      this.posts[groupId].unshift(optimistic);
      this.updateChatLastMessage(groupId, `You posted: ${content.substring(0, 20)}...`, optimistic.timestamp);
    }
    return this.posts[groupId];
  }

  async toggleLike(groupId: string, postId: string): Promise<Post[]> {
    const groupPosts = this.posts[groupId];
    if (!groupPosts) return [];
    const idx = groupPosts.findIndex(p => p.id === postId);
    if (idx > -1) {
      const post = groupPosts[idx];
      this.posts[groupId][idx] = { ...post, isLikedByMe: !post.isLikedByMe, likes: post.isLikedByMe ? post.likes - 1 : post.likes + 1 };
    }
    try {
      await apiClient.post(`/groups/${groupId}/posts/${postId}/like`);
    } catch {
      if (idx > -1) {
        const post = this.posts[groupId][idx];
        this.posts[groupId][idx] = { ...post, isLikedByMe: !post.isLikedByMe, likes: post.isLikedByMe ? post.likes - 1 : post.likes + 1 };
      }
    }
    return [...(this.posts[groupId] ?? [])];
  }

  // ─── User Discovery & Connections ─────────────────────────────────────────────────

  async searchUsers(query: string): Promise<User[]> {
    try {
      const raw = await apiClient.get<any[]>(`/users/search?q=${encodeURIComponent(query)}`);
      return (raw ?? []).map((u: any) => ({
        id: u.id,
        name: u.name,
        avatar: u.avatar ?? `https://picsum.photos/seed/${u.id}/200`,
        bio: u.bio ?? '',
        interests: u.interests ? Object.keys(u.interests) : [],
        profession: u.profession,
        age: u.age,
        connectionsCount: 0,
        interestRatings: u.interests ?? {},
      }));
    } catch {
      return [];
    }
  }

  async getMyConnections(): Promise<User[]> {
    try {
      const raw = await apiClient.get<any[]>('/users/connections/me');
      return (raw ?? []).map(({ user: u }: any) => ({
        id: u.id,
        name: u.name,
        avatar: u.avatar ?? `https://picsum.photos/seed/${u.id}/200`,
        bio: u.bio ?? '',
        interests: u.interests ? Object.keys(u.interests) : [],
        profession: u.profession,
        age: u.age,
        connectionsCount: 0,
        interestRatings: u.interests ?? {},
      }));
    } catch {
      return [];
    }
  }

  async getPendingRequests(): Promise<any[]> {
    try {
      return await apiClient.get<any[]>('/users/connections/pending');
    } catch {
      return [];
    }
  }

  async sendConnectionRequest(userId: string): Promise<{ id: string }> {
    if (!UUID_V4_REGEX.test(userId)) {
      throw new Error('This profile is demo data and cannot receive connection requests.');
    }
    const res = await apiClient.post<{ id: string }>(`/users/${userId}/connect`);
    return res;
  }

  async acceptConnection(connectionId: string): Promise<void> {
    await apiClient.put(`/users/connections/${connectionId}/accept`);
  }

  async getConnectionStatus(userId: string): Promise<{ status: string | null; connectionId: string | null; isRequester: boolean }> {
    if (!UUID_V4_REGEX.test(userId)) {
      return { status: null, connectionId: null, isRequester: false };
    }
    try {
      const res = await apiClient.get<{ status: string | null; connectionId: string | null; isRequester: boolean }>(`/users/${userId}/connection-status`);
      return res ?? { status: null, connectionId: null, isRequester: false };
    } catch {
      return { status: null, connectionId: null, isRequester: false };
    }
  }

  async declineConnection(connectionId: string): Promise<void> {
    await apiClient.put(`/users/connections/${connectionId}/decline`);
  }

  async removeConnection(connectionId: string): Promise<void> {
    await apiClient.delete(`/users/connections/${connectionId}`);
  }

  // ─── Notifications ────────────────────────────────────────────────────────

  onNotification(callback: NotificationListener): () => void {
    this.notificationListeners.push(callback);
    return () => {
      this.notificationListeners = this.notificationListeners.filter(l => l !== callback);
    };
  }

  async getNotifications(params?: { limit?: number; offset?: number }): Promise<NotificationPage> {
    try {
      const limit = params?.limit ?? 20;
      const offset = params?.offset ?? 0;
      const res = await apiClient.get<any>(`/notifications?limit=${limit}&offset=${offset}`);
      // Backward compatibility: older backend may still return Notification[] directly.
      if (Array.isArray(res)) {
        return {
          items: res,
          total: res.length,
          limit,
          offset,
          hasMore: false,
        };
      }
      return {
        items: Array.isArray(res?.items) ? res.items : [],
        total: Number(res?.total) || 0,
        limit: Number(res?.limit) || limit,
        offset: Number(res?.offset) || offset,
        hasMore: Boolean(res?.hasMore),
      };
    } catch {
      return { items: [], total: 0, limit: params?.limit ?? 20, offset: params?.offset ?? 0, hasMore: false };
    }
  }

  async getUnreadNotificationCount(): Promise<number> {
    try {
      const res = await apiClient.get<{ count: number }>('/notifications/unread-count');
      return res?.count ?? 0;
    } catch {
      return 0;
    }
  }

  async getUnreadConversationCount(): Promise<number> {
    try {
      const res = await apiClient.get<{ count: number }>('/chats/unread-conversations-count');
      return res?.count ?? 0;
    } catch {
      return 0;
    }
  }

  async markNotificationRead(id: string): Promise<void> {
    await apiClient.patch(`/notifications/${id}/read`);
  }

  async markAllNotificationsRead(): Promise<void> {
    await apiClient.patch('/notifications/read-all');
  }

  // ─── AI Passthrough ────────────────────────────────────────────────────────

  async converse(message: string, conversationId?: string) {
    return apiClient.post('/ai/converse', { message, conversationId });
  }

  async executeAction(action: any, conversationId: string) {
    return apiClient.post('/ai/execute-action', { action, conversationId });
  }

  async declineAction(conversationId: string) {
    return apiClient.post('/ai/decline-action', { conversationId });
  }
}

export const chatService = new ChatService();

