import React, { useState, useEffect, useRef } from 'react';
import { aiChatStore } from '../services/aiChatStore';
import { InlineEventForm } from './InlineEventForm';
import { Message } from '../types';
import { webAuthService } from '../services/authService';

interface RightSidebarAgentProps {
  onExpand: () => void;
}

export const RightSidebarAgent: React.FC<RightSidebarAgentProps> = ({ onExpand }) => {
  const [messages, setMessages] = useState<Message[]>(aiChatStore.getMessages());
  const [isTyping, setIsTyping] = useState(aiChatStore.getIsTyping());
  const [showEventForm, setShowEventForm] = useState(aiChatStore.isEventFormVisible());
  const [inputText, setInputText] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const currentUserId = webAuthService.getUser()?.id ?? '';

  useEffect(() => {
    const unsub = aiChatStore.subscribe((msgs, typing) => {
      setMessages(msgs);
      setIsTyping(typing);
      setShowEventForm(aiChatStore.isEventFormVisible());
    });
    return unsub;
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleSend = () => {
    const text = inputText.trim();
    if (!text) return;
    setInputText('');
    aiChatStore.sendMessage(text, currentUserId);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const actionProposal = aiChatStore.getActionProposal();

  const formatTime = (iso: string) =>
    new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  // Show only the last 20 messages to keep sidebar compact
  const displayMessages = messages.slice(-20);

  return (
    <aside className="w-72 xl:w-80 flex-shrink-0 hidden xl:flex flex-col sticky top-14 h-[calc(100vh-3.5rem)]">
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm flex flex-col h-full mx-0 mt-4 mr-0 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-3 py-2.5 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center flex-shrink-0">
              <span className="text-white text-xs font-bold">AI</span>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-gray-900 leading-none">AI Assistant</h3>
              <p className="text-[10px] text-green-500 font-medium mt-0.5">● Online</p>
            </div>
          </div>
          <button
            onClick={onExpand}
            title="Open full AI chat"
            className="p-1.5 rounded hover:bg-gray-100 transition-colors text-gray-400 hover:text-gray-600"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
            </svg>
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2 no-scrollbar">
          {displayMessages.map((msg) => {
            const isMe = msg.senderId === currentUserId || msg.senderId === 'me';
            return (
              <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-xl px-3 py-1.5 text-xs ${
                    isMe
                      ? 'bg-blue-600 text-white rounded-br-sm'
                      : 'bg-gray-100 text-gray-800 rounded-bl-sm'
                  }`}
                >
                  <p className="leading-relaxed whitespace-pre-wrap break-words">{msg.text}</p>
                  <p className={`text-[10px] mt-0.5 text-right ${isMe ? 'text-blue-200' : 'text-gray-400'}`}>
                    {formatTime(msg.timestamp)}
                  </p>
                </div>
              </div>
            );
          })}

          {/* Inline Event Form */}
          {showEventForm && (
            <InlineEventForm
              compact
              defaults={aiChatStore.getEventFormDefaults()}
              onSubmit={(data, img) => aiChatStore.submitEventForm(data, img)}
              onCancel={() => aiChatStore.hideEventForm()}
            />
          )}

          {/* Action Proposal */}
          {actionProposal && (
            <div className="bg-white border border-gray-200 rounded-xl p-2.5 shadow-sm">
              <p className="text-xs font-semibold text-gray-800 mb-1">Action Required</p>
              <p className="text-xs text-gray-600 mb-2">{actionProposal.message}</p>
              <div className="flex gap-2">
                <button
                  onClick={() => aiChatStore.declineAction()}
                  className="flex-1 text-xs py-1 rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors font-medium"
                >
                  Decline
                </button>
                <button
                  onClick={() => aiChatStore.approveAction()}
                  className="flex-1 text-xs py-1 rounded-full bg-blue-600 text-white hover:bg-blue-700 transition-colors font-medium"
                >
                  Approve
                </button>
              </div>
            </div>
          )}

          {/* Typing indicator */}
          {isTyping && (
            <div className="flex justify-start">
              <div className="bg-gray-100 rounded-xl rounded-bl-sm px-3 py-2 flex items-center gap-1">
                <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" />
                <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Suggestions */}
        <div className="px-2 pb-1.5 pt-1 flex gap-1.5 overflow-x-auto no-scrollbar flex-shrink-0">
          {['Find events', 'Interest groups', 'Search people'].map((s) => (
            <button
              key={s}
              onClick={() => aiChatStore.sendMessage(s, currentUserId)}
              className="whitespace-nowrap text-[10px] px-3 py-1.5 rounded-full bg-blue-50 text-blue-600 border border-blue-200 hover:bg-blue-100 transition-colors flex-shrink-0 font-medium"
            >
              {s}
            </button>
          ))}
        </div>

        {/* Input */}
        <div className="border-t border-gray-100 p-2 flex-shrink-0">
          <div className="flex items-center gap-2 bg-gray-50 rounded-full px-3 py-1.5 border border-gray-200 focus-within:border-blue-300 transition-colors">
            <input
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              type="text"
              placeholder={actionProposal || showEventForm ? 'Fill the form above...' : 'Ask AI anything...'}
              disabled={!!actionProposal || showEventForm}
              className="flex-1 bg-transparent outline-none text-xs text-gray-800 placeholder-gray-400"
            />
            <button
              onClick={handleSend}
              disabled={!inputText.trim() || !!actionProposal || showEventForm}
              className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors flex-shrink-0 ${
                inputText.trim() && !actionProposal
                  ? 'bg-blue-600 text-white hover:bg-blue-700'
                  : 'bg-gray-200 text-gray-400'
              }`}
            >
              <svg className="w-3 h-3 transform rotate-90" fill="currentColor" viewBox="0 0 20 20">
                <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
