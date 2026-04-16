import React, { useEffect, useState } from 'react';
import { User, SubscriptionTier } from '../types';
import { webAuthService } from '../services/authService';
import { apiClient } from '../services/apiClient';

interface SettingsPageProps {
  currentUser: User;
  subscriptionTier: SubscriptionTier;
  onClose: () => void;
  onLogout: () => void;
  onUpgrade: (tier: SubscriptionTier) => void;
  onUserUpdate: () => void;
}

type Section =
  | 'account'
  | 'privacy'
  | 'notifications'
  | 'appearance'
  | 'subscription'
  | 'data';

const SECTIONS: { id: Section; label: string; icon: string }[] = [
  { id: 'account', label: 'Account', icon: '👤' },
  { id: 'privacy', label: 'Privacy', icon: '🔒' },
  { id: 'notifications', label: 'Notifications', icon: '🔔' },
  { id: 'appearance', label: 'Appearance', icon: '🎨' },
  { id: 'subscription', label: 'Subscription', icon: '⭐' },
  { id: 'data', label: 'Data & Activity', icon: '📊' },
];

const Toggle: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }> = ({
  checked,
  onChange,
  label,
  description,
}) => (
  <div className="flex items-center justify-between py-3 border-b border-gray-100 last:border-b-0">
    <div className="flex-1 mr-4">
      <p className="text-sm font-medium text-gray-900">{label}</p>
      {description && <p className="text-xs text-gray-500 mt-0.5">{description}</p>}
    </div>
    <button
      onClick={() => onChange(!checked)}
      className={`relative w-10 h-5 rounded-full transition-colors flex-shrink-0 ${checked ? 'bg-blue-600' : 'bg-gray-300'}`}
    >
      <span
        className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0.5'
        }`}
      />
    </button>
  </div>
);

type PrivacySettingsPayload = {
  isProfilePublic: boolean;
  locationSharingEnabled: boolean;
  showOnlineStatus: boolean;
  showInSearchResults: boolean;
};

type NotificationSettingsPayload = {
  allowConnectionRequestNotifications: boolean;
  allowEventUpdateNotifications: boolean;
  allowMessageNotifications: boolean;
  allowAiSuggestionNotifications: boolean;
  allowEmailNotifications: boolean;
};

export const SettingsPage: React.FC<SettingsPageProps> = ({
  currentUser,
  subscriptionTier,
  onClose,
  onLogout,
  onUpgrade,
  onUserUpdate,
}) => {
  const [activeSection, setActiveSection] = useState<Section>('account');

  // Account fields
  const [editName, setEditName] = useState(currentUser.name);
  const [editBio, setEditBio] = useState(currentUser.bio ?? '');
  const [editProfession, setEditProfession] = useState(currentUser.profession ?? '');
  const [savedAccount, setSavedAccount] = useState(false);

  // Privacy toggles
  const [profilePublic, setProfilePublic] = useState(true);
  const [locationSharing, setLocationSharing] = useState(true);
  const [showOnlineStatus, setShowOnlineStatus] = useState(true);
  const [showInSearch, setShowInSearch] = useState(true);
  const [initialPrivacy, setInitialPrivacy] = useState<PrivacySettingsPayload | null>(null);
  const [savingPrivacy, setSavingPrivacy] = useState(false);
  const [savedPrivacy, setSavedPrivacy] = useState(false);

  // Notification toggles
  const [notifConnections, setNotifConnections] = useState(true);
  const [notifEvents, setNotifEvents] = useState(true);
  const [notifMessages, setNotifMessages] = useState(true);
  const [notifAI, setNotifAI] = useState(false);
  const [notifEmail, setNotifEmail] = useState(true);
  const [initialNotifications, setInitialNotifications] = useState<NotificationSettingsPayload | null>(null);
  const [savingNotifications, setSavingNotifications] = useState(false);
  const [savedNotifications, setSavedNotifications] = useState(false);

  // Appearance
  const [darkMode, setDarkMode] = useState(document.documentElement.classList.contains('dark'));
  const [compactView, setCompactView] = useState(false);

  // Data
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  const handleToggleDark = (value: boolean) => {
    setDarkMode(value);
    if (value) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  const handleSaveAccount = () => {
    webAuthService.updateStoredUser({
      name: editName,
      bio: editBio,
      profession: editProfession,
    });
    onUserUpdate();
    setSavedAccount(true);
    setTimeout(() => setSavedAccount(false), 2000);
  };

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const data = await apiClient.get<{
          privacy: PrivacySettingsPayload;
          notifications: NotificationSettingsPayload;
        }>('/users/me/settings');

        setProfilePublic(data.privacy.isProfilePublic);
        setLocationSharing(data.privacy.locationSharingEnabled);
        setShowOnlineStatus(data.privacy.showOnlineStatus);
        setShowInSearch(data.privacy.showInSearchResults);
        setInitialPrivacy(data.privacy);

        setNotifConnections(data.notifications.allowConnectionRequestNotifications);
        setNotifEvents(data.notifications.allowEventUpdateNotifications);
        setNotifMessages(data.notifications.allowMessageNotifications);
        setNotifAI(data.notifications.allowAiSuggestionNotifications);
        setNotifEmail(data.notifications.allowEmailNotifications);
        setInitialNotifications(data.notifications);
      } catch {
        const fallbackPrivacy: PrivacySettingsPayload = {
          isProfilePublic: true,
          locationSharingEnabled: true,
          showOnlineStatus: true,
          showInSearchResults: true,
        };
        const fallbackNotifications: NotificationSettingsPayload = {
          allowConnectionRequestNotifications: true,
          allowEventUpdateNotifications: true,
          allowMessageNotifications: true,
          allowAiSuggestionNotifications: false,
          allowEmailNotifications: true,
        };
        setInitialPrivacy(fallbackPrivacy);
        setInitialNotifications(fallbackNotifications);
      }
    };

    loadSettings();
  }, []);

  const currentPrivacy: PrivacySettingsPayload = {
    isProfilePublic: profilePublic,
    locationSharingEnabled: locationSharing,
    showOnlineStatus,
    showInSearchResults: showInSearch,
  };

  const currentNotifications: NotificationSettingsPayload = {
    allowConnectionRequestNotifications: notifConnections,
    allowEventUpdateNotifications: notifEvents,
    allowMessageNotifications: notifMessages,
    allowAiSuggestionNotifications: notifAI,
    allowEmailNotifications: notifEmail,
  };

  const hasPrivacyChanges =
    !!initialPrivacy &&
    JSON.stringify(currentPrivacy) !== JSON.stringify(initialPrivacy);

  useEffect(() => {
    if (hasPrivacyChanges) {
      setSavedPrivacy(false);
    }
  }, [hasPrivacyChanges]);

  const hasNotificationChanges =
    !!initialNotifications &&
    JSON.stringify(currentNotifications) !== JSON.stringify(initialNotifications);

  useEffect(() => {
    if (hasNotificationChanges) {
      setSavedNotifications(false);
    }
  }, [hasNotificationChanges]);

  const handleSavePrivacy = async () => {
    if (!hasPrivacyChanges) return;
    setSavingPrivacy(true);
    try {
      const data = await apiClient.put<{ privacy: PrivacySettingsPayload }>(
        '/users/me/settings/privacy',
        currentPrivacy,
      );
      setInitialPrivacy(data.privacy);
      webAuthService.updateStoredUser(data.privacy);
      setSavedPrivacy(true);
    } catch (error: any) {
      alert(error?.message || 'Failed to save privacy settings.');
    } finally {
      setSavingPrivacy(false);
    }
  };

  const handleSaveNotifications = async () => {
    if (!hasNotificationChanges) return;
    setSavingNotifications(true);
    try {
      const data = await apiClient.put<{ notifications: NotificationSettingsPayload }>(
        '/users/me/settings/notifications',
        currentNotifications,
      );
      setInitialNotifications(data.notifications);
      webAuthService.updateStoredUser(data.notifications);
      setSavedNotifications(true);
    } catch (error: any) {
      alert(error?.message || 'Failed to save notification settings.');
    } finally {
      setSavingNotifications(false);
    }
  };

  const renderAccount = () => (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-gray-900">Account Settings</h2>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Display Name</label>
        <input
          value={editName}
          onChange={(e) => setEditName(e.target.value)}
          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-200 bg-white"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Profession / Headline</label>
        <input
          value={editProfession}
          onChange={(e) => setEditProfession(e.target.value)}
          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-200 bg-white"
          placeholder="e.g. Software Engineer at Acme"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Bio / About</label>
        <textarea
          value={editBio}
          onChange={(e) => setEditBio(e.target.value)}
          rows={3}
          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-200 bg-white resize-none"
          placeholder="Tell people a bit about yourself..."
        />
      </div>
      <div className="pt-2 border-t border-gray-100">
        <p className="text-sm font-semibold text-gray-700 mb-2">Change Password</p>
        <input
          type="password"
          placeholder="Current password"
          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-200 bg-white mb-2"
        />
        <input
          type="password"
          placeholder="New password (min 8 characters)"
          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-200 bg-white mb-2"
        />
        <input
          type="password"
          placeholder="Confirm new password"
          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-200 bg-white"
        />
      </div>
      <button
        onClick={handleSaveAccount}
        className={`w-full py-2.5 rounded-lg font-semibold text-sm transition-colors ${
          savedAccount
            ? 'bg-green-600 text-white'
            : 'bg-blue-600 text-white hover:bg-blue-700'
        }`}
      >
        {savedAccount ? '✓ Saved!' : 'Save Changes'}
      </button>
    </div>
  );

  const renderPrivacy = () => (
    <div className="space-y-2">
      <h2 className="text-lg font-bold text-gray-900">Privacy Settings</h2>
      <p className="text-sm text-gray-500 mb-3">Control who can see your information.</p>
      <div className="bg-white rounded-lg border border-gray-200 p-4 space-y-0">
        <Toggle
          checked={profilePublic}
          onChange={setProfilePublic}
          label="Public profile"
          description="Allow anyone to find and view your profile"
        />
        <Toggle
          checked={locationSharing}
          onChange={setLocationSharing}
          label="Location sharing"
          description="Share your location for nearby people & visits"
        />
        <Toggle
          checked={showOnlineStatus}
          onChange={setShowOnlineStatus}
          label="Show online status"
          description="Let connections see when you're active"
        />
        <Toggle
          checked={showInSearch}
          onChange={setShowInSearch}
          label="Appear in search results"
          description="Let others find you by name or profession"
        />
      </div>
      <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mt-3">
        <p className="text-xs text-amber-700">
          <strong>Note:</strong> Turning off location sharing will disable visit check-in, nearby people, and proximity-based group features.
        </p>
      </div>
      <button
        onClick={handleSavePrivacy}
        disabled={!hasPrivacyChanges || savingPrivacy}
        className="w-full py-2.5 rounded-lg font-semibold text-sm transition-colors bg-blue-600 text-white hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
      >
        {savingPrivacy
          ? 'Saving...'
          : savedPrivacy
          ? '✓ Saved!'
          : hasPrivacyChanges
          ? 'Save Changes'
          : 'No Changes'}
      </button>
    </div>
  );

  const renderNotifications = () => (
    <div className="space-y-2">
      <h2 className="text-lg font-bold text-gray-900">Notification Preferences</h2>
      <p className="text-sm text-gray-500 mb-3">Choose what you want to be notified about.</p>
      <div className="bg-white rounded-lg border border-gray-200 p-4 space-y-0">
        <Toggle
          checked={notifConnections}
          onChange={setNotifConnections}
          label="Connection requests"
          description="New requests and accepted connections"
        />
        <Toggle
          checked={notifEvents}
          onChange={setNotifEvents}
          label="Event updates"
          description="Invitations, reminders and changes"
        />
        <Toggle
          checked={notifMessages}
          onChange={setNotifMessages}
          label="New messages"
          description="Direct messages and group activity"
        />
        <Toggle
          checked={notifAI}
          onChange={setNotifAI}
          label="AI suggestions"
          description="Proactive tips from your AI assistant"
        />
        <Toggle
          checked={notifEmail}
          onChange={setNotifEmail}
          label="Email notifications"
          description="Receive important updates via email"
        />
      </div>
      <button
        onClick={handleSaveNotifications}
        disabled={!hasNotificationChanges || savingNotifications}
        className="w-full py-2.5 rounded-lg font-semibold text-sm transition-colors bg-blue-600 text-white hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
      >
        {savingNotifications ? 'Saving...' : savedNotifications ? '✓ Saved!' : hasNotificationChanges ? 'Save Changes' : 'No Changes'}
      </button>
    </div>
  );

  const renderAppearance = () => (
    <div className="space-y-2">
      <h2 className="text-lg font-bold text-gray-900">Appearance</h2>
      <p className="text-sm text-gray-500 mb-3">Customise how Triber AI looks for you.</p>
      <div className="bg-white rounded-lg border border-gray-200 p-4 space-y-0">
        <Toggle
          checked={darkMode}
          onChange={handleToggleDark}
          label="Dark mode"
          description="Use a darker colour scheme"
        />
        <Toggle
          checked={compactView}
          onChange={setCompactView}
          label="Compact view"
          description="Show more content with reduced spacing"
        />
      </div>
      <div className="mt-4">
        <p className="text-sm font-semibold text-gray-700 mb-2">Colour Theme</p>
        <div className="flex gap-3">
          {[
            { color: 'bg-blue-600', label: 'Blue', value: 'blue' },
            { color: 'bg-indigo-600', label: 'Indigo', value: 'indigo' },
            { color: 'bg-emerald-600', label: 'Green', value: 'green' },
            { color: 'bg-violet-600', label: 'Purple', value: 'violet' },
          ].map((t) => (
            <button
              key={t.value}
              title={t.label}
              className={`w-8 h-8 rounded-full ${t.color} border-2 border-transparent hover:border-gray-400 transition-all`}
            />
          ))}
        </div>
        <p className="text-xs text-gray-400 mt-1">Theme switching coming soon</p>
      </div>
    </div>
  );

  const renderSubscription = () => (
    <div className="space-y-3">
      <h2 className="text-lg font-bold text-gray-900">Subscription</h2>
      <p className="text-sm text-gray-500">
        Current plan:{' '}
        <span className="font-semibold capitalize text-blue-600">{subscriptionTier}</span>
      </p>

      {/* Free */}
      <div className={`border-2 rounded-xl p-4 ${subscriptionTier === 'free' ? 'border-gray-400 bg-gray-50' : 'border-gray-200'}`}>
        <div className="flex justify-between items-start mb-2">
          <h3 className="font-bold text-gray-900">Free</h3>
          {subscriptionTier === 'free' && (
            <span className="text-xs bg-gray-200 text-gray-600 px-2 py-0.5 rounded-full font-medium">Current</span>
          )}
        </div>
        <ul className="text-sm text-gray-600 space-y-1">
          <li>✓ 5 nearby connections visible</li>
          <li>✓ Basic AI chat</li>
          <li>✓ All public events</li>
        </ul>
      </div>

      {/* Basic */}
      <div className={`border-2 rounded-xl p-4 ${subscriptionTier === 'basic' ? 'border-blue-600 bg-blue-50' : 'border-gray-200'}`}>
        <div className="flex justify-between items-start mb-2">
          <h3 className="font-bold text-gray-900">Basic — ₹699/mo</h3>
          {subscriptionTier === 'basic' ? (
            <span className="text-xs bg-blue-600 text-white px-2 py-0.5 rounded-full font-medium">Current</span>
          ) : (
            <button
              onClick={() => onUpgrade('basic')}
              className="text-xs bg-blue-600 text-white px-3 py-1 rounded-full font-semibold hover:bg-blue-700 transition-colors"
            >
              Upgrade
            </button>
          )}
        </div>
        <ul className="text-sm text-gray-600 space-y-1">
          <li>✓ 10 nearby connections visible</li>
          <li>✓ Advanced AI features</li>
          <li>✓ Interest group expanded reach</li>
          <li>✓ Event reputation filter</li>
        </ul>
      </div>

      {/* Pro */}
      <div className={`border-2 rounded-xl p-4 ${subscriptionTier === 'pro' ? 'border-purple-600 bg-purple-50' : 'border-gray-200'}`}>
        <div className="flex justify-between items-start mb-2">
          <h3 className="font-bold text-gray-900">Pro — ₹999/mo</h3>
          {subscriptionTier === 'pro' ? (
            <span className="text-xs bg-purple-600 text-white px-2 py-0.5 rounded-full font-medium">Current</span>
          ) : (
            <button
              onClick={() => onUpgrade('pro')}
              className="text-xs bg-purple-600 text-white px-3 py-1 rounded-full font-semibold hover:bg-purple-700 transition-colors"
            >
              Upgrade
            </button>
          )}
        </div>
        <ul className="text-sm text-gray-600 space-y-1">
          <li>✓ See ALL nearby people</li>
          <li>✓ Unlimited AI conversations</li>
          <li>✓ Analytics & profile insights</li>
          <li>✓ Priority support</li>
          <li>✓ All Basic features</li>
        </ul>
      </div>
    </div>
  );

  const renderData = () => (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-gray-900">Data & Activity</h2>

      <div className="bg-white rounded-lg border border-gray-200 divide-y divide-gray-100">
        <button
          onClick={() => alert('Data export will be emailed to you shortly.')}
          className="w-full flex items-center justify-between px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 transition-colors text-left"
        >
          <div>
            <p className="font-medium">Export your data</p>
            <p className="text-xs text-gray-500">Download a copy of your profile and activity</p>
          </div>
          <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
        </button>

        <button
          onClick={() => alert('Visit history cleared.')}
          className="w-full flex items-center justify-between px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 transition-colors text-left"
        >
          <div>
            <p className="font-medium">Clear visit history</p>
            <p className="text-xs text-gray-500">Remove all recorded check-in history</p>
          </div>
          <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        </button>

        <button
          onClick={() => alert('AI conversation history cleared.')}
          className="w-full flex items-center justify-between px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 transition-colors text-left"
        >
          <div>
            <p className="font-medium">Clear AI conversation history</p>
            <p className="text-xs text-gray-500">Reset your AI chat context</p>
          </div>
          <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
        </button>
      </div>

      {/* Delete account */}
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <h3 className="text-sm font-semibold text-red-700 mb-1">Delete Account</h3>
        <p className="text-xs text-red-600 mb-3">
          This will permanently delete your profile, messages, and all data. This action cannot be undone.
        </p>
        {!showDeleteConfirm ? (
          <button
            onClick={() => setShowDeleteConfirm(true)}
            className="px-4 py-2 bg-red-600 text-white text-sm font-semibold rounded-lg hover:bg-red-700 transition-colors"
          >
            Delete my account
          </button>
        ) : (
          <div className="space-y-2">
            <p className="text-xs font-medium text-red-700">Type DELETE to confirm:</p>
            <input
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              className="w-full border border-red-300 rounded-lg px-3 py-2 text-sm outline-none bg-white"
              placeholder="DELETE"
            />
            <div className="flex gap-2">
              <button
                onClick={() => { setShowDeleteConfirm(false); setDeleteConfirmText(''); }}
                className="flex-1 py-2 bg-gray-100 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-200 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (deleteConfirmText === 'DELETE') {
                    alert('Account deletion request submitted.');
                    onLogout();
                  } else {
                    alert('Please type DELETE exactly to confirm.');
                  }
                }}
                disabled={deleteConfirmText !== 'DELETE'}
                className="flex-1 py-2 bg-red-600 text-white text-sm font-semibold rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  const renderContent = () => {
    switch (activeSection) {
      case 'account': return renderAccount();
      case 'privacy': return renderPrivacy();
      case 'notifications': return renderNotifications();
      case 'appearance': return renderAppearance();
      case 'subscription': return renderSubscription();
      case 'data': return renderData();
    }
  };

  return (
    <div className="fixed inset-0 z-[200] bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-gray-50 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-white border-b border-gray-200 px-5 py-4 flex items-center justify-between flex-shrink-0">
          <h1 className="text-xl font-bold text-gray-900">Settings</h1>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500 hover:text-gray-700 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex flex-1 overflow-hidden">
          {/* Left nav */}
          <nav className="w-44 flex-shrink-0 bg-white border-r border-gray-200 py-2 overflow-y-auto">
            {SECTIONS.map((sec) => (
              <button
                key={sec.id}
                onClick={() => setActiveSection(sec.id)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors text-left ${
                  activeSection === sec.id
                    ? 'bg-blue-50 text-blue-700 font-semibold border-r-2 border-blue-600'
                    : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                <span className="text-base leading-none">{sec.icon}</span>
                {sec.label}
              </button>
            ))}

            {/* Logout at bottom of nav */}
            <div className="mt-auto pt-4 px-4 pb-2">
              <button
                onClick={onLogout}
                className="w-full flex items-center gap-2 text-sm text-red-600 hover:text-red-700 py-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                Sign Out
              </button>
            </div>
          </nav>

          {/* Content */}
          <main className="flex-1 overflow-y-auto p-5">
            {renderContent()}
          </main>
        </div>
      </div>
    </div>
  );
};
