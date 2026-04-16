import React, { useState, useEffect, useRef } from 'react';
import { chatService } from '../services/chatService';
import { webAuthService } from '../services/authService';
import { aiChatStore } from '../services/aiChatStore';
import { Message, Chat } from '../types';

interface ChatScreenProps {
  chatId: string;
  onBack: () => void;
  onHeaderClick: (chat: Chat) => void;
  // This would be passed down from a navigator in a real app
  onNavigate?: (type: string, id: string) => void; 
}

// A new component for the rich card
const ActionProposalCard = ({ proposal, onApprove, onDecline }) => {
    if (!proposal) return null;

    return (
        <div className="bg-white p-3 rounded-lg shadow-md my-2 max-w-sm border border-gray-200">
            <h3 className="font-semibold text-gray-800">Action Required</h3>
            <p className="text-sm text-gray-600 my-2">{proposal.explanation}</p>
            <div className="text-xs bg-gray-100 p-2 rounded font-mono text-gray-700 break-words">
                <p><strong>Tool:</strong> {proposal.toolName}</p>
                <p><strong>Arguments:</strong> {JSON.stringify(proposal.toolArgs)}</p>
            </div>
            <div className="flex justify-end space-x-2 mt-3">
                <button 
                    onClick={onDecline} 
                    className="px-3 py-1 text-sm font-medium text-gray-700 bg-gray-200 rounded-md hover:bg-gray-300"
                >
                    Decline
                </button>
                <button 
                    onClick={onApprove}
                    className="px-3 py-1 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
                >
                    Approve
                </button>
            </div>
        </div>
    );
};


export const ChatScreen: React.FC<ChatScreenProps> = ({ chatId, onBack, onHeaderClick, onNavigate }) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [chatInfo, setChatInfo] = useState<Chat | undefined>(undefined);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // AI-specific state — only used when NOT isAiChat (regular chats keep local state)
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [actionProposal, setActionProposal] = useState<any | undefined>(undefined);

  // Resolve the current user's real ID for correct isMe detection
  const currentUserId = webAuthService.getUser()?.id ?? '';

  const isAiChat = chatId === 'ai-chat';

  // For AI chat: subscribe to shared aiChatStore so sidebar and full screen share the same history
  useEffect(() => {
    if (!isAiChat) return;
    setChatInfo({
      id: 'ai-chat',
      name: 'AI Agent',
      avatar: 'https://picsum.photos/seed/ai/200',
      type: 'direct',
      lastMessage: 'Ask me anything...',
      timestamp: new Date().toISOString(),
      unread: 0,
    });
    const unsub = aiChatStore.subscribe((msgs, typing) => {
      setMessages(msgs);
      setIsTyping(typing);
      setActionProposal(aiChatStore.getActionProposal());
    });
    return unsub;
  }, [isAiChat]);

  useEffect(() => {
    if (isAiChat) return;
    // Regular person-to-person chat
    setChatInfo(chatService.getChat(chatId));
    chatService.markAsRead(chatId);
    const unsubscribe = chatService.subscribeMessages(chatId, (_, newMessages) =>
      setMessages([...newMessages]),
    );
    return unsubscribe;
  }, [chatId, isAiChat]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  // ── Send for regular (person-to-person) chats ──────────────────────────────
  const handleSendRegular = () => {
    const text = inputText.trim();
    if (!text) return;
    setInputText('');
    chatService.sendMessage(chatId, text);
    // The subscribeMessages listener will add the message automatically
  };

  // ── Send for AI chat — delegates to shared aiChatStore ───────────────────
  const handleSendAI = () => {
    const text = inputText.trim();
    if (!text) return;
    setInputText('');
    aiChatStore.sendMessage(text, currentUserId);
  };

  const handleSend = isAiChat ? handleSendAI : handleSendRegular;

  const handleApproveAction = () => {
    aiChatStore.approveAction();
    setActionProposal(undefined);
  };

  const handleDeclineAction = () => {
    aiChatStore.declineAction();
    setActionProposal(undefined);
  };


  const handleCall = (type: 'audio' | 'video') => {
      alert(`Starting ${type} call...`);
  };

  const formatTime = (isoString: string) => {
    return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getStatusIcon = (status?: string) => {
    if (status === 'sent') return <span className="text-blue-200">✓</span>;
    if (status === 'delivered') return <span className="text-blue-200">✓✓</span>;
    if (status === 'read') return <span className="text-white">✓✓</span>;
    return null;
  };
  
  if (!chatInfo) return <div className="h-full flex items-center justify-center">Loading...</div>;

  // This is a simplified render logic. A real app would have better message rendering.
  return (
    <div className="flex flex-col h-full bg-gradient-to-b from-blue-50 to-gray-100">
      {/* Header */}
       <div className="bg-gradient-to-r from-blue-700 to-blue-600 px-4 py-3 flex items-center shadow-md sticky top-0 z-20">
        <button onClick={onBack} className="mr-2 text-blue-200 hover:text-white flex items-center transition-colors">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        </button>
        <div
            onClick={() => onHeaderClick(chatService.getChat(chatId) ?? chatInfo)}
            className="flex-1 flex items-center cursor-pointer active:opacity-70"
        >
            <img src={chatInfo.avatar} className="w-10 h-10 rounded-full bg-blue-400 object-cover border-2 border-blue-400/50" alt="avatar" />
            <div className="ml-3 flex-1 overflow-hidden">
                <h2 className="font-semibold text-white truncate">{chatInfo.name}</h2>
                <p className="text-xs text-blue-200 truncate">
                    {isTyping ? <span className="text-green-300 font-medium">typing...</span> : (chatId === 'ai-chat' ? 'Online' : 'Tap for profile')}
                </p>
            </div>
        </div>
        {chatId !== 'ai-chat' && (
            <div className="flex space-x-3 text-blue-200">
            <button onClick={() => handleCall('audio')} className="hover:text-white transition-colors p-1">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
            </button>
            <button onClick={() => handleCall('video')} className="hover:text-white transition-colors p-1">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
            </button>
            </div>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-1">
        {messages.map((msg, index) => {
          const isMe = msg.senderId === currentUserId || msg.senderId === 'me';
          return (
            <div key={msg.id} className={`flex mb-1.5 ${isMe ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 shadow-sm relative ${isMe ? 'bg-blue-600 text-white rounded-br-md' : 'bg-white text-gray-900 rounded-bl-md border border-gray-100'}`}>
                <p className="text-sm leading-relaxed">{msg.text}</p>
                 <div className={`text-right text-[10px] mt-1 ${isMe ? 'text-blue-200' : 'text-gray-400'}`}>
                    {formatTime(msg.timestamp)}
                    {isMe && getStatusIcon(msg.status)}
                 </div>
              </div>
            </div>
          );
        })}

        {actionProposal && (
             <div className="flex justify-start">
                <ActionProposalCard 
                    proposal={actionProposal} 
                    onApprove={handleApproveAction} 
                    onDecline={handleDeclineAction} 
                />
            </div>
        )}

        {isTyping && (
           <div className="flex justify-start">
             <div className="bg-white rounded-lg px-4 py-3 shadow-sm flex items-center space-x-1">
               <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"></div>
               <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
               <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
             </div>
           </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="bg-white p-3 safe-pb flex items-center border-t border-gray-200 shadow-sm">
        <div className="flex-1 bg-gray-50 rounded-2xl mx-1 px-4 py-2.5 flex items-center border border-gray-200 focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100 transition-all">
           <input
             value={inputText}
             onChange={(e) => setInputText(e.target.value)}
             onKeyDown={(e) => e.key === 'Enter' && handleSend()}
             type="text"
             className="w-full bg-transparent outline-none text-sm text-gray-800 placeholder-gray-400"
             placeholder={actionProposal ? 'Approve or decline the action above' : isAiChat ? 'Message AI Agent...' : 'Message...'}
             disabled={!!actionProposal}
           />
        </div>
        <button
          onClick={handleSend}
          disabled={!inputText.trim() || !!actionProposal}
          className={`p-2.5 rounded-full ml-1 transition-all ${inputText.trim() && !actionProposal ? 'bg-blue-600 text-white shadow-md hover:bg-blue-700' : 'bg-gray-100 text-gray-400'}`}
        >
          <svg className="w-5 h-5 transform rotate-90" fill="currentColor" viewBox="0 0 20 20"><path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" /></svg>
        </button>
      </div>
    </div>
  );
};
