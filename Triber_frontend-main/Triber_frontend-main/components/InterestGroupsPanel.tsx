import React, { useState, useEffect, useCallback } from 'react';
import { apiClient } from '../services/apiClient';

// ─── Constants ─────────────────────────────────────────────────────────────

const INTEREST_GROUPS = [
  { slug: 'tech', name: 'Tech', emoji: '💻', description: 'Technology, coding, startups' },
  { slug: 'music', name: 'Music', emoji: '🎵', description: 'Music lovers and musicians' },
  { slug: 'sports', name: 'Sports', emoji: '⚽', description: 'Sports and outdoor activities' },
  { slug: 'food', name: 'Food', emoji: '🍜', description: 'Foodies and culinary arts' },
  { slug: 'art', name: 'Art', emoji: '🎨', description: 'Visual arts, design, creativity' },
  { slug: 'travel', name: 'Travel', emoji: '✈️', description: 'Travelers and explorers' },
  { slug: 'gaming', name: 'Gaming', emoji: '🎮', description: 'Video games and esports' },
  { slug: 'books', name: 'Books', emoji: '📚', description: 'Reading and literature' },
  { slug: 'fitness', name: 'Fitness', emoji: '💪', description: 'Health, fitness, wellness' },
  { slug: 'film', name: 'Film', emoji: '🎬', description: 'Movies, TV, film making' },
];

// ─── Types ─────────────────────────────────────────────────────────────────

interface Member {
  id: string;
  name: string;
  avatar: string;
  profession?: string;
  bio?: string;
  distance: number;
}

interface Post {
  id: string;
  author: { id: string; name: string; avatar: string; profession?: string };
  content: string;
  likesCount: number;
  isLikedByMe: boolean;
  createdAt: string;
  targetUserIds?: string[];
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function formatTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function formatDist(km: number): string {
  if (km < 1) return `${(km * 1000).toFixed(0)} m`;
  return `${km.toFixed(1)} km`;
}

// ─── Sub-components ─────────────────────────────────────────────────────────

interface GroupFeedViewProps {
  slug: string;
  name: string;
  emoji: string;
  location: GeolocationCoordinates | null;
  tier: 'free' | 'premium';
  onBack: () => void;
}

const GroupFeedView: React.FC<GroupFeedViewProps> = ({ slug, name, emoji, location, tier, onBack }) => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [postContent, setPostContent] = useState('');
  const [isPosting, setIsPosting] = useState(false);
  const [view, setView] = useState<'posts' | 'members'>('posts');

  const y = tier === 'premium' ? 20 : 4;
  const x = tier === 'premium' ? 10 : 2;

  const fetchPosts = useCallback(async () => {
    try {
      setLoadingPosts(true);
      const data: any = await apiClient.get(`/interest-groups/${slug}/posts`);
      setPosts(Array.isArray(data) ? data : []);
    } catch {
      setPosts([]);
    } finally {
      setLoadingPosts(false);
    }
  }, [slug]);

  const fetchMembers = useCallback(async () => {
    if (!location) return;
    try {
      setLoadingMembers(true);
      const data: any = await apiClient.get(
        `/interest-groups/${slug}/members?latitude=${location.latitude}&longitude=${location.longitude}`,
      );
      setMembers(data?.members ?? []);
    } catch {
      setMembers([]);
    } finally {
      setLoadingMembers(false);
    }
  }, [slug, location]);

  useEffect(() => {
    fetchPosts();
    fetchMembers();
  }, [fetchPosts, fetchMembers]);

  const handlePost = async () => {
    if (!postContent.trim()) return;
    if (!location) {
      alert('Enable location to post — your post is delivered to nearby members.');
      return;
    }
    setIsPosting(true);
    try {
      const newPost: any = await apiClient.post(`/interest-groups/${slug}/posts`, {
        content: postContent.trim(),
        latitude: location.latitude,
        longitude: location.longitude,
      });
      setPosts((prev) => [newPost, ...prev]);
      setPostContent('');
    } catch (err: any) {
      alert(err.message ?? 'Failed to post. Try again.');
    } finally {
      setIsPosting(false);
    }
  };

  const handleLike = async (postId: string) => {
    try {
      const res: any = await apiClient.post(`/interest-groups/${slug}/posts/${postId}/like`);
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId ? { ...p, likesCount: res.likesCount, isLikedByMe: res.liked } : p,
        ),
      );
    } catch { /* ignore */ }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center px-4 py-3 border-b bg-white sticky top-0 z-10">
        <button onClick={onBack} className="text-gray-500 mr-3"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button>
        <span className="text-2xl mr-2">{emoji}</span>
        <div className="flex-1">
          <h2 className="font-bold text-gray-900 text-lg leading-tight">{name}</h2>
          <p className="text-xs text-gray-500">
            {location ? `Showing ${x} closest members, posts reach ${y} people` : 'Enable location for proximity features'}
          </p>
        </div>
        {tier === 'premium' && (
          <span className="bg-purple-600 text-white text-[10px] font-bold px-2 py-1 rounded-full">PRO</span>
        )}
      </div>

      {/* Sub-tabs */}
      <div className="flex border-b bg-white">
        <button
          onClick={() => setView('posts')}
          className={`flex-1 py-2.5 text-sm font-semibold ${view === 'posts' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500'}`}
        >
          📝 Posts
        </button>
        <button
          onClick={() => setView('members')}
          className={`flex-1 py-2.5 text-sm font-semibold ${view === 'members' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500'}`}
        >
          👥 Nearby Members
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto bg-gray-50">
        {view === 'posts' ? (
          <div className="p-3 space-y-3">
            {/* Compose box */}
            <div className="bg-white rounded-xl p-3 shadow-sm border">
              <textarea
                className="w-full text-sm text-gray-800 resize-none outline-none placeholder-gray-400 min-h-[60px]"
                placeholder={`Share something with nearby ${name} enthusiasts…`}
                value={postContent}
                onChange={(e) => setPostContent(e.target.value)}
                maxLength={500}
              />
              <div className="flex justify-between items-center mt-2">
                <span className="text-xs text-gray-400">{postContent.length}/500</span>
                <div className="flex items-center gap-2">
                  {!location && (
                    <span className="text-xs text-amber-600">📍 Location needed</span>
                  )}
                  {tier === 'free' && (
                    <span className="text-xs text-gray-400">→ {y} nearby</span>
                  )}
                  <button
                    onClick={handlePost}
                    disabled={!postContent.trim() || isPosting}
                    className="bg-blue-600 text-white text-sm font-bold px-4 py-1.5 rounded-full disabled:opacity-40 disabled:cursor-not-allowed hover:bg-blue-700 transition-colors"
                  >
                    {isPosting ? '…' : 'Post'}
                  </button>
                </div>
              </div>
            </div>

            {/* Posts feed */}
            {loadingPosts ? (
              <div className="text-center py-8 text-gray-400 text-sm">Loading posts…</div>
            ) : posts.length === 0 ? (
              <div className="text-center py-12">
                <div className="text-4xl mb-3">{emoji}</div>
                <p className="text-gray-700 font-semibold">No posts yet</p>
                <p className="text-sm text-gray-400 mt-1">Be the first to post in the {name} group!</p>
              </div>
            ) : (
              posts.map((post) => (
                <div key={post.id} className="bg-white rounded-xl p-3 shadow-sm border">
                  <div className="flex items-center gap-2 mb-2">
                    <img
                      src={post.author?.avatar || 'https://picsum.photos/200'}
                      className="w-8 h-8 rounded-full object-cover"
                      alt=""
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm text-gray-900 truncate">{post.author?.name}</p>
                      {post.author?.profession && (
                        <p className="text-xs text-gray-400 truncate">{post.author.profession}</p>
                      )}
                    </div>
                    <span className="text-xs text-gray-400 whitespace-nowrap">{formatTime(post.createdAt)}</span>
                  </div>
                  <p className="text-sm text-gray-800 leading-relaxed">{post.content}</p>
                  <div className="flex items-center gap-3 mt-2 pt-2 border-t border-gray-50">
                    <button
                      onClick={() => handleLike(post.id)}
                      className="flex items-center gap-1 text-sm text-gray-500 hover:text-red-500 transition-colors"
                    >
                      <span>{post.isLikedByMe ? '❤️' : '🤍'}</span>
                      <span>{post.likesCount}</span>
                    </button>
                    {post.targetUserIds && (
                      <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
                        📡 {post.targetUserIds.length} nearby
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="bg-white">
            {!location ? (
              <div className="text-center py-12">
                <div className="text-4xl mb-3">📍</div>
                <p className="text-gray-700 font-semibold">Location needed</p>
                <p className="text-sm text-gray-400 mt-1">Enable location to see nearby members.</p>
              </div>
            ) : loadingMembers ? (
              <div className="text-center py-8 text-gray-400 text-sm">Finding nearby members…</div>
            ) : members.length === 0 ? (
              <div className="text-center py-12">
                <div className="text-4xl mb-3">👥</div>
                <p className="text-gray-700 font-semibold">No members nearby</p>
                <p className="text-sm text-gray-400 mt-1">
                  Nobody with {name} interest in your area yet — invite friends!
                </p>
              </div>
            ) : (
              <>
                <p className="text-xs text-gray-400 px-4 py-2 border-b">
                  {tier === 'free' ? `Showing ${x} closest (free tier)` : `Showing ${x} closest (premium)`}
                </p>
                {members.map((m) => (
                  <div key={m.id} className="flex items-center px-4 py-3 border-b border-gray-100">
                    <img
                      src={m.avatar || 'https://picsum.photos/200'}
                      className="w-10 h-10 rounded-full object-cover mr-3"
                      alt=""
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm text-gray-900">{m.name}</p>
                      <p className="text-xs text-gray-400 truncate">{m.profession || m.bio || ''}</p>
                    </div>
                    <span className="text-xs font-semibold text-blue-600 whitespace-nowrap">
                      {formatDist(m.distance)}
                    </span>
                  </div>
                ))}
                {tier === 'free' && (
                  <div className="bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-100 px-4 py-3 text-center">
                    <p className="text-sm font-semibold text-purple-700">🔒 See 10 closest members</p>
                    <p className="text-xs text-gray-500 mt-0.5">Upgrade to Premium to expand your reach</p>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// ─── Main Panel ─────────────────────────────────────────────────────────────

interface InterestGroupsPanelProps {
  currentUser: { subscriptionTier?: string };
}

export const InterestGroupsPanel: React.FC<InterestGroupsPanelProps> = ({ currentUser }) => {
  const [location, setLocation] = useState<GeolocationCoordinates | null>(null);
  const [locError, setLocError] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<(typeof INTEREST_GROUPS)[number] | null>(null);
  const [memberPreviews, setMemberPreviews] = useState<Record<string, Member[]>>({});

  const tier: 'free' | 'premium' =
    currentUser?.subscriptionTier === 'premium' ? 'premium' : 'free';

  // Get location on mount
  useEffect(() => {
    if (!navigator.geolocation) { setLocError(true); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => setLocation(pos.coords),
      () => setLocError(true),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }, []);

  // Push location update to backend (1 km drift handled server-side)
  useEffect(() => {
    if (!location) return;
    apiClient
      .put('/users/location', { latitude: location.latitude, longitude: location.longitude })
      .catch(() => { /* non-critical */ });
  }, [location]);

  // Prefetch member previews for the grid
  useEffect(() => {
    if (!location) return;
    const x = tier === 'premium' ? 10 : 2;
    for (const group of INTEREST_GROUPS) {
      apiClient
        .get<{ members: Member[] }>(
          `/interest-groups/${group.slug}/members?latitude=${location.latitude}&longitude=${location.longitude}`,
        )
        .then((res: any) => {
          setMemberPreviews((prev) => ({ ...prev, [group.slug]: res?.members?.slice(0, 3) ?? [] }));
        })
        .catch(() => {});
    }
  }, [location, tier]);

  if (selectedGroup) {
    return (
      <GroupFeedView
        slug={selectedGroup.slug}
        name={selectedGroup.name}
        emoji={selectedGroup.emoji}
        location={location}
        tier={tier}
        onBack={() => setSelectedGroup(null)}
      />
    );
  }

  return (
    <div className="flex flex-col h-full bg-gray-50">
      {/* Header */}
      <div className="bg-white px-4 py-3 border-b sticky top-0 z-10">
        <h2 className="text-xl font-bold text-gray-900">Interest Groups</h2>
        <p className="text-xs text-gray-500 mt-0.5">
          {location
            ? 'Showing closest members per group near you'
            : locError
            ? '⚠️ Location unavailable — member lists are hidden'
            : '📍 Getting your location…'}
        </p>
      </div>

      {/* Tier badge */}
      {tier === 'free' && (
        <div className="mx-4 mt-3 bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-100 rounded-xl px-4 py-2.5 flex justify-between items-center">
          <div>
            <p className="text-sm font-semibold text-purple-700">Free Tier</p>
            <p className="text-xs text-gray-500">Showing 2 closest members · Posts reach 4 people</p>
          </div>
          <span className="text-purple-700 text-lg">⭐</span>
        </div>
      )}

      {tier === 'premium' && (
        <div className="mx-4 mt-3 bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl px-4 py-2.5 flex justify-between items-center">
          <div>
            <p className="text-sm font-bold text-white">Premium</p>
            <p className="text-xs text-purple-100">Showing 10 closest · Posts reach 20 people</p>
          </div>
          <span className="text-white text-lg">✨</span>
        </div>
      )}

      {/* Group list */}
      <div className="flex-1 overflow-y-auto">
        <div className="bg-white divide-y divide-gray-100">
          {INTEREST_GROUPS.map((group) => {
            const previews = memberPreviews[group.slug] ?? [];
            return (
              <button
                key={group.slug}
                onClick={() => setSelectedGroup(group)}
                className="w-full flex items-center px-4 py-3 text-left hover:bg-gray-50 transition-colors"
              >
                <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center text-xl">
                  {group.emoji}
                </div>
                <div className="flex-1 min-w-0 ml-3">
                  <p className="font-semibold text-gray-900 text-sm truncate">{group.name}</p>
                  <p className="text-xs text-gray-400 truncate">{group.description}</p>
                  {previews.length > 0 ? (
                    <div className="mt-2 flex items-center">
                      <div className="flex -space-x-2 mr-2">
                        {previews.map((m, i) => (
                          <img
                            key={m.id}
                            src={m.avatar || 'https://picsum.photos/200'}
                            className="w-6 h-6 rounded-full border-2 border-white object-cover"
                            style={{ zIndex: 3 - i }}
                            alt=""
                          />
                        ))}
                      </div>
                      <span className="text-[11px] text-blue-600 font-medium">
                        {previews.length} nearby
                      </span>
                    </div>
                  ) : location ? (
                    <p className="text-[11px] text-gray-300 mt-2">No members nearby yet</p>
                  ) : (
                    <p className="text-[11px] text-gray-300 mt-2">📍 Enable location</p>
                  )}
                </div>
                <span className="text-gray-300 text-lg">›</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
