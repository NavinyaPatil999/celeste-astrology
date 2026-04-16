import React, { ReactNode, useState } from 'react';

interface LayoutProps {
  children?: ReactNode;
  activeTab: string;
  onTabChange: (tab: string) => void;
  onSearch?: (query: string) => void;
  searchResults?: ReactNode;
  notificationCount?: number;
  messageCount?: number;
  onNotificationsClick?: () => void;
  /** Desktop-only: rendered in the left sidebar column */
  leftSidebar?: ReactNode;
  /** Desktop-only: rendered in the right sidebar column */
  rightSidebar?: ReactNode;
  /** Desktop-only: rendered as the top navbar (replaces mobile top bar) */
  navbar?: ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({
  children,
  activeTab,
  onTabChange,
  onSearch,
  searchResults,
  notificationCount = 0,
  messageCount = 0,
  onNotificationsClick,
  leftSidebar,
  rightSidebar,
  navbar,
}) => {
  // Mobile bottom tabs include AI Agent; desktop hides it (AI is always in right sidebar)
  const mobileTabs = [
    { id: 'chat', label: 'Chat', icon: '💬' },
    { id: 'visits', label: 'Visits', icon: '📍' },
    { id: 'agent', label: 'AI Agent', icon: '✨', highlight: true },
    { id: 'events', label: 'Events', icon: '📅' },
    { id: 'profile', label: 'Profile', icon: '👤' },
  ];

  const [searchQuery, setSearchQuery] = useState('');

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const q = e.target.value;
    setSearchQuery(q);
    if (onSearch) onSearch(q);
  };

  return (
    <>
      {/* ── DESKTOP layout (lg+) ──────────────────────────────────────────── */}
      <div className="hidden lg:flex flex-col h-full bg-gray-100">
        {/* Navbar (full-width, fixed inside container) */}
        {navbar}

        {/* 3-column body */}
        <div className="flex-1 overflow-hidden">
          <div className="max-w-7xl mx-auto h-full flex gap-4 px-4">
            {/* Left sidebar */}
            {leftSidebar}

            {/* Main content */}
            <main className="flex-1 flex flex-col py-4 min-w-0">
              <div className="bg-white rounded-lg border border-gray-200 shadow-sm flex-1 min-h-0 overflow-hidden relative flex flex-col">
                {children}
              </div>
            </main>

            {/* Right sidebar (AI) */}
            {rightSidebar}
          </div>
        </div>
      </div>

      {/* ── MOBILE layout (<lg): current design unchanged ────────────────── */}
      <div className="flex lg:hidden flex-col h-full bg-gray-50">
        {/* Mobile Top Search Bar */}
        <div className="bg-white px-4 py-2 shadow-sm z-30 sticky top-0">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <span className="absolute left-3 top-2.5 text-gray-400">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={handleSearchChange}
                placeholder="Search events, people, groups..."
                className="w-full bg-gray-100 rounded-full py-2 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 transition-all"
              />
              {searchQuery && searchResults && (
                <div className="absolute top-12 left-0 right-0 bg-white rounded-xl shadow-xl border border-gray-100 max-h-64 overflow-y-auto z-50">
                  {searchResults}
                </div>
              )}
            </div>
            {/* Notification Bell */}
            <button
              onClick={onNotificationsClick}
              className="relative flex-shrink-0 w-9 h-9 flex items-center justify-center rounded-full hover:bg-gray-100 active:bg-gray-200 transition-colors"
              aria-label="Notifications"
            >
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
              {notificationCount > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center px-0.5 leading-none">
                  {notificationCount > 99 ? '99+' : notificationCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Content Area */}
        <div className="flex-1 overflow-hidden relative flex flex-col min-h-0">
          {children}
        </div>

        {/* Mobile Bottom Navigation */}
        <nav className="bg-white border-t border-gray-200 px-2 pb-safe pt-2 z-50">
          <ul className="flex justify-between items-end h-16 pb-2">
            {mobileTabs.map((tab) => {
              const isActive = activeTab === tab.id;

              if (tab.highlight) {
                return (
                  <li key={tab.id} className="flex-1 flex flex-col justify-end items-center relative">
                    <div className="absolute -top-6 flex flex-col items-center">
                      <button
                        onClick={() => onTabChange(tab.id)}
                        className={`w-12 h-12 rounded-full flex items-center justify-center shadow-lg transform transition-transform active:scale-95 ${
                          isActive
                            ? 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white ring-4 ring-white'
                            : 'bg-gray-900 text-white border-4 border-white'
                        }`}
                      >
                        <span className="text-xl">{tab.icon}</span>
                      </button>
                      <span className="text-[10px] font-medium mt-1 text-gray-900">{tab.label}</span>
                    </div>
                    <div className="h-10 w-full" />
                  </li>
                );
              }

              return (
                <li key={tab.id} className="flex-1">
                  <button
                    onClick={() => onTabChange(tab.id)}
                    className={`w-full flex flex-col items-center justify-center space-y-1 ${
                      isActive ? 'text-blue-600' : 'text-gray-400'
                    }`}
                  >
                    <span className="text-xl relative">
                      {tab.icon}
                      {tab.id === 'chat' && messageCount > 0 && (
                        <span className="absolute -top-1.5 -right-3 min-w-[16px] h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center px-0.5 leading-none">
                          {messageCount > 99 ? '99+' : messageCount}
                        </span>
                      )}
                    </span>
                    <span className="text-[10px] font-medium">{tab.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </>
  );
};
