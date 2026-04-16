import React, { useState, useEffect, useRef } from 'react';
import { chatService } from '../services/chatService';
import { getSummary } from '../services/geminiService';
import { Chat, Post, User } from '../types';

interface GroupFeedProps {
  chatId: string;
  onBack: () => void;
  onHeaderClick: (chat: Chat) => void;
  onViewProfile: (user: User) => void;
}

export const GroupFeed: React.FC<GroupFeedProps> = ({ chatId, onBack, onHeaderClick, onViewProfile }) => {
  const [chatInfo, setChatInfo] = useState<Chat | undefined>(undefined);
  const [posts, setPosts] = useState<Post[]>([]);
  const [newPostContent, setNewPostContent] = useState('');
  const [isPosting, setIsPosting] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setChatInfo(chatService.getChat(chatId));
    // Load posts from API
    chatService.loadPosts(chatId).then(setPosts);
    chatService.markAsRead(chatId);
  }, [chatId]);

  const handlePost = async () => {
      if(!newPostContent.trim()) return;
      setIsPosting(true);
      const updatedPosts = await chatService.addPost(chatId, newPostContent);
      setPosts([...updatedPosts]);
      setNewPostContent('');
      setIsPosting(false);
  };

  const handleLike = async (postId: string) => {
      const updatedPosts = await chatService.toggleLike(chatId, postId);
      setPosts(updatedPosts);
  };

  const handleComment = (postId: string) => {
      // For MVP, just a prompt or alert
      const comment = prompt("Enter your comment:");
      if (comment) {
          alert("Comment added! (UI update simulated)");
          // In a real app, update post comments here
      }
  };

  const handleShare = (postId: string) => {
      navigator.clipboard.writeText(`Check out this post: ${postId}`);
      alert("Post link copied to clipboard!");
  };

  const handleUploadClick = () => {
      fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
          alert(`Selected image: ${e.target.files[0].name}. (Upload simulated)`);
          // In real app, upload and get URL
      }
  };

  const handleSummarize = async () => {
      if (posts.length === 0) {
          setSummary("No posts to summarize yet.");
          return;
      }
      setIsSummarizing(true);
      const content = posts.map(p => `${p.author.name}: ${p.content}`).join('\n');
      const result = await getSummary(content);
      setSummary(result);
      setIsSummarizing(false);
  };

  const handleCall = (type: 'audio' | 'video') => {
      alert(`Starting group ${type} call...`);
  };

  if (!chatInfo) return <div className="h-full flex items-center justify-center">Loading...</div>;

  return (
    <div className="flex flex-col h-full bg-gray-100">
      {/* Header */}
      <div className="bg-white px-3 py-2 flex items-center shadow-sm sticky top-0 z-20">
        <button onClick={onBack} className="mr-2 text-blue-600 flex items-center">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        </button>
        <div 
            onClick={() => onHeaderClick(chatInfo)}
            className="flex-1 flex items-center cursor-pointer active:opacity-70"
        >
            <img src={chatInfo.avatar} className="w-9 h-9 rounded-full bg-gray-200 object-cover" alt="avatar" />
            <div className="ml-3 flex-1 overflow-hidden">
                <h2 className="font-semibold text-gray-900 truncate">{chatInfo.name}</h2>
                <p className="text-xs text-gray-500 truncate">{chatInfo.description || 'Community Group'}</p>
            </div>
        </div>
         <div className="flex space-x-4 text-blue-600">
           <button onClick={() => handleCall('audio')}>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
           </button>
           <button onClick={() => handleCall('video')}>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
           </button>
        </div>
      </div>

      {/* Feed Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Create Post Card */}
          <div className="bg-white p-4 rounded-xl shadow-sm">
              <div className="flex space-x-3 mb-3">
                  <div className="w-10 h-10 rounded-full bg-gray-200 overflow-hidden">
                      <img src="https://picsum.photos/200" alt="me" className="w-full h-full object-cover"/>
                  </div>
                  <input 
                    value={newPostContent}
                    onChange={(e) => setNewPostContent(e.target.value)}
                    type="text" 
                    placeholder="Start a discussion..." 
                    className="flex-1 bg-gray-100 rounded-full px-4 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
              </div>
              <div className="flex justify-between items-center pt-2 border-t">
                  <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileChange} />
                  <button onClick={handleUploadClick} className="text-gray-500 text-xs font-bold flex items-center hover:bg-gray-100 px-2 py-1 rounded">
                      📷 Photo
                  </button>
                  <button 
                    onClick={handlePost}
                    disabled={!newPostContent.trim() || isPosting}
                    className="bg-blue-600 text-white text-xs font-bold px-4 py-1.5 rounded-full disabled:opacity-50"
                  >
                      Post
                  </button>
              </div>
          </div>

          {/* AI Action Button & Summary */}
          <div className="flex flex-col items-center space-y-3">
              <button 
                onClick={handleSummarize}
                disabled={isSummarizing}
                className="bg-gradient-to-r from-purple-500 to-indigo-600 text-white px-4 py-2 rounded-full text-xs font-bold shadow-md flex items-center transition-transform active:scale-95"
              >
                  <span className="mr-2">✨</span> 
                  {isSummarizing ? 'AI is summarizing...' : 'Ask AI to summarize group'}
              </button>
              
              {summary && (
                  <div className="w-full bg-indigo-50 border border-indigo-100 rounded-xl p-4 text-sm text-gray-800 leading-relaxed shadow-sm animate-fade-in">
                      <div className="flex justify-between items-start mb-1">
                        <span className="text-xs font-bold text-indigo-600 uppercase">AI Summary</span>
                        <button onClick={() => setSummary(null)} className="text-gray-400 hover:text-gray-600">&times;</button>
                      </div>
                      {summary}
                  </div>
              )}
          </div>

          {/* Posts List */}
          {posts.map(post => (
              <div key={post.id} className="bg-white p-4 rounded-xl shadow-sm">
                  <div className="flex items-center space-x-2 mb-3">
                      <img 
                        onClick={() => onViewProfile(post.author)}
                        src={post.author.avatar} 
                        className="w-8 h-8 rounded-full bg-gray-200 object-cover cursor-pointer hover:opacity-80 transition-opacity"
                        alt={post.author.name}
                      />
                      <div>
                          <p onClick={() => onViewProfile(post.author)} className="text-sm font-bold text-gray-900 cursor-pointer hover:underline">{post.author.name}</p>
                          <p className="text-[10px] text-gray-500">{new Date(post.timestamp).toLocaleTimeString()} • {new Date(post.timestamp).toLocaleDateString()}</p>
                      </div>
                  </div>
                  <p className="text-gray-800 text-sm mb-3 leading-relaxed">
                      {post.content}
                  </p>
                  <div className="flex items-center space-x-4 border-t pt-2 text-gray-500">
                      <button 
                        onClick={() => handleLike(post.id)}
                        className={`flex items-center space-x-1 text-xs font-medium transition-colors ${post.isLikedByMe ? 'text-blue-600' : 'hover:text-blue-600'}`}
                      >
                          <span>{post.isLikedByMe ? '👍' : '⬆'}</span> <span>{post.likes}</span>
                      </button>
                      <button 
                        onClick={() => handleComment(post.id)}
                        className="flex items-center space-x-1 text-xs font-medium hover:text-blue-600"
                      >
                          <span>💬</span> <span>{post.comments.length} Comments</span>
                      </button>
                      <button 
                        onClick={() => handleShare(post.id)}
                        className="flex items-center space-x-1 text-xs font-medium hover:text-blue-600 ml-auto"
                      >
                           <span>↗</span> <span>Share</span>
                      </button>
                  </div>
              </div>
          ))}
          {posts.length === 0 && (
              <div className="text-center text-gray-400 text-sm mt-10">
                  No discussions yet. Be the first to post!
              </div>
          )}
      </div>
    </div>
  );
};
