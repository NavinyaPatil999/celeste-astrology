import React, { useEffect, useState } from 'react';
import { chatService } from '../services/chatService';

type Tier = 'free' | 'premium';

interface DiscussionPost {
  id: string;
  author: {
    id: string;
    name: string;
    avatar: string;
    profession?: string;
  };
  content: string;
  likesCount: number;
  isLikedByMe: boolean;
  createdAt: string;
  targetUserIds?: string[];
}

interface DiscussionMember {
  id?: string;
  _id?: string;
  userId?: string;
  name?: string;
  user?: {
    id?: string;
    name?: string;
    avatar?: string | null;
    profileImage?: string | null;
    photoUrl?: string | null;
  };
  avatar?: string | null;
  profileImage?: string | null;
  photoUrl?: string | null;
  imageUrl?: string | null;
  role?: string;
  profession?: string | null;
  bio?: string | null;
  age?: number | null;
  distanceMeters?: number | null;
  interests?: string[];
}

function formatTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

interface VisitDiscussionPanelProps {
  chatId: string;
  name: string;
  emoji?: string;
  tier: Tier;
  members?: DiscussionMember[];
  onMemberClick?: (member: DiscussionMember) => void;
  onBack: () => void;
}

export const VisitDiscussionPanel: React.FC<VisitDiscussionPanelProps> = ({
  chatId,
  name,
  emoji = '📍',
  tier,
  members = [],
  onMemberClick,
  onBack,
}) => {
  const [posts, setPosts] = useState<DiscussionPost[]>([]);
  const [postContent, setPostContent] = useState('');
  const [isPosting, setIsPosting] = useState(false);
  const [view, setView] = useState<'posts' | 'members'>('posts');
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [failedMemberAvatars, setFailedMemberAvatars] = useState<Record<string, boolean>>({});

  const getMemberId = (member: DiscussionMember): string =>
    member.id || member._id || member.userId || member.user?.id || '';

  const getMemberName = (member: DiscussionMember): string =>
    member.name || member.user?.name || 'Unknown member';

  const getMemberAvatar = (member: DiscussionMember): string =>
    member.avatar ||
    member.profileImage ||
    member.photoUrl ||
    member.imageUrl ||
    member.user?.avatar ||
    member.user?.profileImage ||
    member.user?.photoUrl ||
    `https://picsum.photos/seed/${getMemberId(member) || 'default'}/200`;

  const getInitials = (name: string): string =>
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'U';

  const mapChatPost = (raw: any): DiscussionPost => ({
    id: raw.id,
    author: raw.author
      ? {
          id: raw.author.id,
          name: raw.author.name,
          avatar: raw.author.avatar ?? `https://picsum.photos/seed/${raw.author.id}/200`,
          profession: raw.author.profession,
        }
      : { id: 'unknown', name: 'Unknown', avatar: '', profession: undefined },
    content: raw.content ?? '',
    likesCount: raw.likes ?? raw.likesCount ?? 0,
    isLikedByMe: raw.isLikedByMe ?? false,
    createdAt: raw.createdAt ?? raw.timestamp ?? new Date().toISOString(),
    targetUserIds: raw.targetUserIds,
  });

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      setLoadingPosts(true);
      try {
        chatService.markAsRead(chatId);
        const loaded = await chatService.loadPosts(chatId);
        if (cancelled) return;
        setPosts((loaded ?? []).map(mapChatPost));
      } finally {
        if (!cancelled) setLoadingPosts(false);
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [chatId]);

  const handlePost = async () => {
    if (!postContent.trim()) return;
    setIsPosting(true);
    try {
      const updated = await chatService.addPost(chatId, postContent.trim());
      setPosts((updated ?? []).map(mapChatPost));
      setPostContent('');
    } catch (err: any) {
      alert(err?.message ?? 'Failed to post. Try again.');
    } finally {
      setIsPosting(false);
    }
  };

  const handleLike = async (postId: string) => {
    try {
      const updated = await chatService.toggleLike(chatId, postId);
      setPosts((updated ?? []).map(mapChatPost));
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center px-4 py-3 border-b bg-white sticky top-0 z-10">
        <button onClick={onBack} className="text-gray-500 mr-3">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        </button>
        {/* <span className="text-2xl mr-2">{emoji}</span> */}
        <div className="flex-1">
          <h2 className="font-bold text-gray-900 text-lg leading-tight">{name}</h2>
          <p className="text-xs text-gray-500">
            {tier === 'premium' ? 'PRO discussion' : 'Community discussion'}
          </p>
        </div>
        {tier === 'premium' && (
          <span className="bg-purple-600 text-white text-[10px] font-bold px-2 py-1 rounded-full">
            PRO
          </span>
        )}
      </div>

      <div className="flex border-b bg-white">
        <button
          onClick={() => setView('posts')}
          className={`flex-1 py-2.5 text-sm font-semibold ${
            view === 'posts' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500'
          }`}
        >
          Posts
        </button>
        <button
          onClick={() => setView('members')}
          className={`flex-1 py-2.5 text-sm font-semibold ${
            view === 'members' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500'
          }`}
        >
          Nearby Members
        </button>
      </div>

      <div className="flex-1 overflow-y-auto bg-gray-50">
        {view === 'posts' ? (
          <div className="p-3 space-y-3">
            <div className="bg-white rounded-xl p-3 shadow-sm border">
              <textarea
                className="w-full text-sm text-gray-800 resize-none outline-none placeholder-gray-400 min-h-[60px]"
                placeholder="Start a discussion..."
                value={postContent}
                onChange={(e) => setPostContent(e.target.value)}
                maxLength={500}
              />
              <div className="flex justify-between items-center mt-2">
                <span className="text-xs text-gray-400">{postContent.length}/500</span>
                <button
                  onClick={handlePost}
                  disabled={!postContent.trim() || isPosting}
                  className="bg-blue-600 text-white text-sm font-bold px-4 py-1.5 rounded-full disabled:opacity-40 disabled:cursor-not-allowed hover:bg-blue-700 transition-colors"
                >
                  {isPosting ? '...' : 'Post'}
                </button>
              </div>
            </div>

            {loadingPosts ? (
              <div className="text-center py-8 text-gray-400 text-sm">Loading posts...</div>
            ) : posts.length === 0 ? (
              <div className="text-center py-12">
                <div className="text-4xl mb-3">{emoji}</div>
                <p className="text-gray-700 font-semibold">No posts yet</p>
                <p className="text-sm text-gray-400 mt-1">Be the first to post in this discussion!</p>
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
                      <span>{post.isLikedByMe ? 'Liked' : 'Like'}</span>
                      <span>{post.likesCount}</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : members.length === 0 ? (
          <div className="bg-white">
            <div className="text-center py-12 px-4">
              <div className="text-4xl mb-3">Members</div>
              <p className="text-gray-700 font-semibold">No nearby members yet</p>
              <p className="text-sm text-gray-400 mt-1">
                As people check in around this place, they will appear here.
              </p>
            </div>
          </div>
        ) : (
          <div className="p-3 space-y-2">
            {members.map((member, index) => {
              const memberId = getMemberId(member);
              const memberName = getMemberName(member);
              const memberAvatar = getMemberAvatar(member);
              const key = memberId || `${memberName}-${index}`;
              const avatarFailed = failedMemberAvatars[key];

              return (
                <div
                  key={key}
                  className="bg-white rounded-xl p-3 border shadow-sm flex items-center gap-3 cursor-pointer hover:bg-gray-50"
                  onClick={() =>
                    onMemberClick?.({
                      ...member,
                      id: memberId,
                      name: memberName,
                      avatar: memberAvatar,
                    })
                  }
                >
                  {memberAvatar && !avatarFailed ? (
                    <img
                      src={memberAvatar}
                      onError={() =>
                        setFailedMemberAvatars((prev) => ({ ...prev, [key]: true }))
                      }
                      className="w-10 h-10 rounded-full object-cover border border-gray-100"
                      alt={memberName}
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-gray-200 border border-gray-100 flex items-center justify-center text-xs text-gray-700 font-medium">
                      {getInitials(memberName)}
                    </div>
                  )}
                  <p className="text-sm font-semibold text-gray-900 truncate">{memberName}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
