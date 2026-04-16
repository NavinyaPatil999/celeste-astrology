import React from 'react';
import { User, SubscriptionTier } from '../types';

interface LeftSidebarProps {
  currentUser: User;
  subscriptionTier: SubscriptionTier;
  connectionsCount: number;
  onViewProfile: () => void;
  onViewConnections: () => void;
  onOpenPremium: () => void;
  onTabChange: (tab: string) => void;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  currentUser,
  subscriptionTier,
  connectionsCount,
  onViewProfile,
  onViewConnections,
  onOpenPremium,
  onTabChange,
}) => {
  const tierColor =
    subscriptionTier === 'pro'
      ? 'from-blue-700 to-blue-800'
      : subscriptionTier === 'basic'
      ? 'from-blue-500 to-blue-600'
      : 'from-gray-400 to-gray-500';

  return (
    <aside className="w-60 xl:w-64 flex-shrink-0 hidden lg:flex flex-col gap-3 pt-4 pb-4 sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto no-scrollbar">
      {/* Profile Card */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm">
        {/* Banner */}
        <div className="h-14 bg-gradient-to-r from-blue-700 to-blue-600 relative">
          <button
            onClick={onViewProfile}
            className="absolute -bottom-6 left-4 block"
          >
            <img
              src={currentUser.avatar}
              className="w-12 h-12 rounded-full border-2 border-white object-cover shadow-md hover:opacity-90 transition-opacity"
              alt={currentUser.name}
            />
          </button>
        </div>

        <div className="pt-8 pb-3 px-4">
          <button onClick={onViewProfile} className="block text-left hover:underline">
            <h3 className="font-semibold text-gray-900 text-sm leading-tight">
              {currentUser.name}
            </h3>
            <p className="text-xs text-gray-500 mt-0.5 leading-snug line-clamp-2">
              {currentUser.profession ?? currentUser.bio ?? ''}
            </p>
          </button>

          {/* Subscription badge */}
          <div className="mt-2">
            <span
              className={`inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-gradient-to-r ${tierColor} text-white`}
            >
              {subscriptionTier} Plan
            </span>
          </div>

          <div className="mt-3 border-t border-gray-100 pt-2 space-y-2">
            {/* Connections */}
            <button
              onClick={onViewConnections}
              className="w-full flex justify-between items-center text-xs hover:bg-gray-50 py-1 rounded transition-colors"
            >
              <span className="text-gray-500">Connections</span>
              <span className="font-semibold text-blue-600">{connectionsCount}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Quick links */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm py-2">
        <nav className="space-y-0.5">
          <SidebarLinkSvg
            icon={<svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>}
            label="People"
            onClick={() => onTabChange('chat')}
          />
          <SidebarLinkSvg
            icon={<svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>}
            label="Communities"
            onClick={() => onTabChange('chat')}
          />
          <SidebarLinkSvg
            icon={<svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>}
            label="Check-in"
            onClick={() => onTabChange('visits')}
          />
          <SidebarLinkSvg
            icon={<svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
            label="Create Event"
            onClick={() => onTabChange('events')}
          />
        </nav>
      </div>

      {/* Premium CTA (only for free) */}
      {subscriptionTier === 'free' && (
        <div className="bg-gradient-to-br from-blue-50 to-blue-100/50 border border-blue-200 rounded-lg p-3 shadow-sm">
          <div className="flex items-center gap-2 mb-1">
            <svg className="w-4 h-4 text-blue-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            <p className="text-xs font-bold text-blue-800">Try Premium</p>
          </div>
          <p className="text-[11px] text-blue-600 mb-2">
            See more connections, unlock AI features & events.
          </p>
          <button
            onClick={onOpenPremium}
            className="w-full text-xs font-semibold py-1.5 rounded-full border border-blue-400 text-blue-700 hover:bg-blue-100 transition-colors"
          >
            Upgrade to Premium
          </button>
        </div>
      )}

      {/* Footer links */}
      <div className="px-2">
        <div className="flex flex-wrap gap-x-2 gap-y-0.5">
          {['About', 'Help', 'Privacy', 'Terms'].map((item) => (
            <span key={item} className="text-[10px] text-gray-400 cursor-default hover:underline hover:text-blue-500">
              {item}
            </span>
          ))}
        </div>
        <p className="text-[10px] text-gray-400 mt-1">Triber AI © 2026</p>
      </div>
    </aside>
  );
};

const SidebarLinkSvg: React.FC<{ icon: React.ReactNode; label: string; onClick: () => void }> = ({ icon, label, onClick }) => (
  <button
    onClick={onClick}
    className="w-full flex items-center gap-3 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded transition-colors text-left"
  >
    {icon}
    <span>{label}</span>
  </button>
);
