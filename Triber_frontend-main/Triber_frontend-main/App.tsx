import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Layout } from './components/Layout';
import { Navbar } from './components/Navbar';
import { LeftSidebar } from './components/LeftSidebar';
import { RightSidebarAgent } from './components/RightSidebarAgent';
import { SettingsPage } from './components/SettingsPage';
import { aiChatStore } from './services/aiChatStore';
import { chatService } from './services/chatService';
import { ChatScreen } from './components/ChatScreen';
import { InterestGroupsPanel } from './components/InterestGroupsPanel';
import { VisitDiscussionPanel } from './components/VisitDiscussionPanel';
import { InlineEventForm } from './components/InlineEventForm';
import { Message, Chat, Event, Visit, User, Group, SubscriptionTier } from './types';
import { webAuthService, AuthUser } from './services/authService';
import { apiClient } from './services/apiClient';
import { LoginScreen } from './components/auth/LoginScreen';
import { RegisterScreen } from './components/auth/RegisterScreen';
import { NotificationsPanel } from './components/NotificationsPanel';

// ─── Stable module-level utility ───────────────────────────────────────────
const formatChatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
    if (diffDays < 1) return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (diffDays < 2) return 'Yesterday';
    return date.toLocaleDateString();
};

const haversineMeters = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos((lat1 * Math.PI) / 180) *
            Math.cos((lat2 * Math.PI) / 180) *
            Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 1000;
};

// ─── ChatTab extracted to module level so React never re-mounts it ──────────
interface ChatTabProps {
    onOpenChat: (id: string) => void;
    onOpenGroup: (id: string) => void;
    onNewChat: () => void;
    onNewCommunity: () => void;
    currentUser: User;
}

const ChatTab: React.FC<ChatTabProps> = React.memo(({ onOpenChat, onOpenGroup, onNewChat, onNewCommunity, currentUser }) => {
    const [chatFilter, setChatFilter] = useState<'all' | 'people' | 'communities'>('all');
    const [chats, setChats] = useState<Chat[]>([]);

    useEffect(() => {
        const unsubscribe = chatService.subscribeChats(setChats);
        return () => unsubscribe();
    }, []); // runs exactly once — no more infinite remount loop

    const filteredChats = chats
        .filter(chat => {
            if (chatFilter === 'all') return true;
            if (chatFilter === 'people') return chat.type === 'direct';
            if (chatFilter === 'communities') return chat.type === 'group';
            return true;
        })
        .sort(
            (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
        );

    return (
        <div className="flex flex-col flex-1 h-full bg-white min-h-0">
            <div className="px-4 py-3 border-b bg-white sticky top-0 z-10 pt-4">
                <div className="flex items-center justify-between">
                    <div className="flex space-x-2">
                        {(['all', 'people', 'communities'] as const).map(filter => (
                            <button
                                key={filter}
                                onClick={() => setChatFilter(filter)}
                                className={`px-3 py-1 rounded-full text-sm font-medium capitalize ${
                                    chatFilter === filter ? 'bg-black text-white' : 'bg-gray-100 text-gray-600'
                                }`}
                            >
                                {filter}
                            </button>
                        ))}
                    </div>
                    {chatFilter === 'people' && (
                        <button onClick={onNewChat} className="text-blue-600 font-bold text-sm bg-blue-50 px-3 py-1 rounded-full">+ New Chat</button>
                    )}
                    {chatFilter === 'communities' && (
                        <button onClick={onNewCommunity} className="text-blue-600 font-bold text-sm bg-blue-50 px-3 py-1 rounded-full">+ New Community</button>
                    )}
                </div>
            </div>
            {chatFilter === 'communities' ? (
                <InterestGroupsPanel currentUser={currentUser!} />
            ) : (
                <div className="flex-1 overflow-y-auto">
                    {filteredChats.map(chat => (
                        <div
                            key={chat.id}
                            onClick={() => chat.type === 'group' ? onOpenGroup(chat.id) : onOpenChat(chat.id)}
                            className="flex items-center px-4 py-3 border-b hover:bg-gray-50 cursor-pointer"
                        >
                            <img src={chat.avatar} className="w-12 h-12 rounded-full mr-3 bg-gray-200 object-cover" />
                            <div className="flex-1 min-w-0">
                                <div className="flex justify-between items-center mb-0.5">
                                    <h3 className="font-semibold text-gray-900 truncate">{chat.name}</h3>
                                    <span className="text-xs text-gray-400 whitespace-nowrap ml-2">{formatChatTime(chat.timestamp)}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <p className="text-sm text-gray-500 truncate mr-2 flex-1">{chat.lastMessage}</p>
                                    {chat.unread > 0 && (
                                        <span className="bg-blue-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[1.25rem] text-center">{chat.unread}</span>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                    {filteredChats.length === 0 && <div className="text-center text-gray-400 mt-10">No chats found.</div>}
                </div>
            )}
        </div>
    );
});
ChatTab.displayName = 'ChatTab';
// ────────────────────────────────────────────────────────────────────────────

// --- MOCK DATA ---
// (MOCK_USER replaced by real auth; kept as fallback shape reference)
const authUserToUser = (authUser: AuthUser): User => ({
  id: authUser.id,
  name: authUser.name,
  avatar: authUser.avatar ?? 'https://picsum.photos/200',
  bio: authUser.bio ?? '',
  interests: authUser.interests ? Object.keys(authUser.interests) : [],
  interestRatings: authUser.interests ?? {},
  profession: authUser.profession,
  age: authUser.age,
  connectionsCount: authUser.connectionsCount ?? 0,
  photos: authUser.photos ?? [],
});

const MOCK_LIVE_VISIT: Visit = {
  id: 'live1',
  placeName: 'Philz Coffee',
  timestamp: new Date().toISOString(),
  description: 'Market Street, San Francisco',
  category: 'Cafe',
  attendees: [
    { id: 'u3', name: 'Mike', avatar: 'https://picsum.photos/207', bio: 'Founder', interests: ['Tech'], distance: 0.1 },
    { id: 'u4', name: 'Sarah', avatar: 'https://picsum.photos/208', bio: 'Designer', interests: ['Art'], distance: 0.3 },
    { id: 'u5', name: 'Jen', avatar: 'https://picsum.photos/209', bio: 'Product', interests: ['Tech'], distance: 0.2 }
  ],
  groups: [{ id: 'g_tech', name: 'Tech Enthusiasts (SF)', avatar: 'https://picsum.photos/seed/tech/200', members: 12 }]
};

const MOCK_VISITS: Visit[] = [
  { 
    id: 'v1', 
    placeName: 'Blue Bottle Coffee', 
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(), // 4 hours ago
    endTime: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(), // 2 hours ago
    description: 'Morning coffee run', 
    category: 'Cafe',
    attendees: [
      { id: 'u1', name: 'John', avatar: 'https://picsum.photos/204', bio: 'Dev', interests: ['Code'], distance: 5.2 },
      { id: 'u2', name: 'Lisa', avatar: 'https://picsum.photos/205', bio: 'Artist', interests: ['Art'], distance: 12.1 }
    ],
    groups: [{ id: '1', name: 'Design Team', avatar: 'https://picsum.photos/201', members: 45 }]
  }
];

const MOCK_EVENTS: Event[] = [
  { id: '1', title: 'Saturday Cricket Match', time: '2023-10-27T10:00:00', location: 'Central Park', attendees: 12, hostId: 'user2', description: 'Friendly match', category: 'Sports', image: 'https://picsum.photos/seed/cricket/800/400', duration: '4 hours' },
  { id: '2', title: 'Tech Founders Meetup', time: '2023-10-28T18:00:00', location: 'Blue Bottle', attendees: 5, hostId: 'user3', description: 'Networking', category: 'Tech', image: 'https://picsum.photos/seed/techmeet/800/400', duration: '2 hours' },
  { id: '3', title: 'Past Event Demo', time: '2023-01-01T10:00:00', location: 'Old Place', attendees: 20, hostId: 'user2', description: 'Old event', category: 'Social', image: 'https://picsum.photos/seed/old/800/400', duration: '1 hour' },
];

const MOCK_PARTICIPANTS: User[] = [
    { id: 'p1', name: 'Alice', avatar: 'https://picsum.photos/211', bio: 'CEO', interests: ['Tech'], age: 29, profession: 'CEO', connectionsCount: 500, interestRatings: {'Tech': 5, 'Biz': 4}, distance: 2.5 },
    { id: 'p2', name: 'Bob', avatar: 'https://picsum.photos/212', bio: 'CTO', interests: ['Tech'], age: 32, profession: 'CTO', connectionsCount: 320, interestRatings: {'Tech': 5}, distance: 1.8 },
    { id: 'p3', name: 'Charlie', avatar: 'https://picsum.photos/213', bio: 'Dev', interests: ['Code'], age: 25, profession: 'Developer', connectionsCount: 150, distance: 3.0 },
    { id: 'p4', name: 'David', avatar: 'https://picsum.photos/214', bio: 'Designer', interests: ['Art'], age: 28, profession: 'Designer', connectionsCount: 200, distance: 0.5 },
    { id: 'p5', name: 'Eve', avatar: 'https://picsum.photos/215', bio: 'Manager', interests: ['Biz'], age: 35, profession: 'Manager', connectionsCount: 410, distance: 8.4 },
    { id: 'p6', name: 'Frank', avatar: 'https://picsum.photos/216', bio: 'Sales', interests: ['Biz'], age: 30, profession: 'Sales', connectionsCount: 300, distance: 12.0 },
];

// --- COMPONENTS ---

const PremiumModal: React.FC<{currentTier: SubscriptionTier, onClose: () => void, onUpgrade: (t: SubscriptionTier) => void}> = ({ currentTier, onClose, onUpgrade }) => {
    const plans = [
        {
            id: 'free' as SubscriptionTier,
            name: 'Free',
            price: '₹0',
            period: '/forever',
            description: 'Get started with the basics',
            features: [
                '10 AI messages per day',
                '3 nearby people per day',
                '5 connection requests/day',
                'Join 3 interest groups',
                'Join events (3/month)',
                '7-day visit history',
                'Auto check-in (geolocation)',
                'Basic profile',
                'Push notifications',
                'Community support',
            ],
            buttonStyle: 'bg-gray-100 text-gray-600 hover:bg-gray-200',
            cardStyle: 'border-gray-200 bg-white',
            badge: null,
        },
        {
            id: 'basic' as SubscriptionTier,
            name: 'Pro',
            price: '₹499',
            period: '/month',
            description: 'For active networkers',
            features: [
                '50 AI messages per day',
                'AI event creation & people search',
                '25 nearby people per day',
                '25 connection requests/day',
                'Join 10 groups, create 1 community',
                'Create events (3/month)',
                'Voice & video calls',
                'File sharing in chat',
                '90-day message & visit history',
                'Nearby visit discovery',
                'Profile boost in search',
                'Real-time alerts & email support',
            ],
            buttonStyle: 'bg-blue-600 text-white hover:bg-blue-700',
            cardStyle: 'border-blue-500 bg-blue-50/30',
            badge: 'Popular',
        },
        {
            id: 'pro' as SubscriptionTier,
            name: 'ProMax',
            price: '₹999',
            period: '/month',
            description: 'Unlimited everything',
            features: [
                'Unlimited AI messages & actions',
                'AI summaries, reports & smart notifications',
                'See ALL nearby people',
                'Unlimited connections & exports',
                'Unlimited groups & communities',
                'Unlimited events, private & featured',
                'Event & visit analytics',
                'Verified badge & custom profile URL',
                'Unlimited message history & read receipts',
                'Smart notification filter & email digest',
                'Priority support & early access',
                'API access',
            ],
            buttonStyle: 'bg-gradient-to-r from-blue-700 to-blue-900 text-white hover:from-blue-800 hover:to-blue-950',
            cardStyle: 'border-blue-700 bg-gradient-to-b from-blue-50/50 to-white',
            badge: 'Best Value',
        },
    ];

    return (
        <div className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl" onClick={(e) => e.stopPropagation()}>
                {/* Header */}
                <div className="px-8 pt-8 pb-4 text-center relative">
                    <button onClick={onClose} className="absolute top-4 right-4 w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                    <div className="w-12 h-12 bg-blue-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
                        <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                    </div>
                    <h2 className="text-2xl font-bold text-gray-900">Choose your plan</h2>
                    <p className="text-sm text-gray-500 mt-1">Unlock more features and connections with Triber AI</p>
                </div>

                {/* Plans Grid */}
                <div className="px-6 pb-8 grid grid-cols-1 md:grid-cols-3 gap-4">
                    {plans.map((plan) => {
                        const isCurrent = currentTier === plan.id;
                        return (
                            <div key={plan.id} className={`relative border-2 rounded-2xl p-5 flex flex-col transition-all ${isCurrent ? 'ring-2 ring-blue-400 ring-offset-2' : ''} ${plan.cardStyle}`}>
                                {plan.badge && (
                                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-blue-600 text-white shadow-sm">{plan.badge}</span>
                                )}
                                <div className="mb-4">
                                    <h3 className="text-lg font-bold text-gray-900">{plan.name}</h3>
                                    <p className="text-xs text-gray-500 mt-0.5">{plan.description}</p>
                                </div>
                                <div className="mb-5">
                                    <span className="text-3xl font-bold text-gray-900">{plan.price}</span>
                                    <span className="text-sm text-gray-500">{plan.period}</span>
                                </div>
                                <ul className="space-y-2.5 mb-6 flex-1">
                                    {plan.features.map((feature, i) => (
                                        <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                                            <svg className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>
                                            {feature}
                                        </li>
                                    ))}
                                </ul>
                                {isCurrent ? (
                                    <button disabled className="w-full py-2.5 rounded-xl text-sm font-semibold bg-gray-100 text-gray-500 cursor-default">Current Plan</button>
                                ) : (
                                    <button onClick={() => onUpgrade(plan.id)} className={`w-full py-2.5 rounded-xl text-sm font-semibold transition-all shadow-sm ${plan.buttonStyle}`}>
                                        {plan.id === 'free' ? 'Downgrade' : `Get ${plan.name}`}
                                    </button>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

// --- APP ---

const App: React.FC = () => {
  // ── Auth ────────────────────────────────────────────────────────────────────
  const [authUser, setAuthUser] = useState<AuthUser | null>(() => webAuthService.getUser());
  const [authScreen, setAuthScreen] = useState<'login' | 'register'>('login');
  const [authReady, setAuthReady] = useState(false);

  // On mount, if we have a stored user but no in-memory token, silently refresh
  useEffect(() => {
    if (webAuthService.getUser() && !webAuthService.getToken()) {
      webAuthService.refreshToken().then((token) => {
        if (!token) {
          setAuthUser(null);
        }
        setAuthReady(true);
      });
    } else {
      setAuthReady(true);
    }
  }, []);

  const handleLogin = useCallback((user: AuthUser) => {
    setAuthUser(user);
    setAuthScreen('login');
    chatService.connect(user.id);
  }, []);

  const handleLogout = useCallback(() => {
    chatService.disconnect();
    webAuthService.logout();
    setAuthScreen('login');
    setAuthUser(null);
  }, []);

  // Keep auth state in sync with localStorage and auth events
  useEffect(() => {
    const syncAuthUser = () => setAuthUser(webAuthService.getUser());
    const onForceLogout = () => {
      chatService.disconnect();
      syncAuthUser();
      setAuthScreen('login');
    };

    window.addEventListener('auth:logout', onForceLogout);
    window.addEventListener('auth:login', syncAuthUser);

    const storedUser = webAuthService.getUser();
    if (storedUser) {
      chatService.connect(storedUser.id);
    }

    return () => {
      window.removeEventListener('auth:logout', onForceLogout);
      window.removeEventListener('auth:login', syncAuthUser);
    };
  }, []);
  // ────────────────────────────────────────────────────────────────────────────

  const [events, setEvents] = useState<Event[]>([]);
  const [activeTab, setActiveTab] = useState('agent');
  const [lastNonNotificationTab, setLastNonNotificationTab] = useState('agent');
  const [subscriptionTier, setSubscriptionTier] = useState<SubscriptionTier>('free');
  const [showPremiumModal, setShowPremiumModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  // Navigation States (Stack Order)
  const [viewingConnectionsOf, setViewingConnectionsOf] = useState<User | null>(null);
  const [viewingChildProfile, setViewingChildProfile] = useState<User | null>(null); // For deeper navigation from Connections
  const [viewingProfile, setViewingProfile] = useState<User | null>(null);
  const [isCreatingEvent, setIsCreatingEvent] = useState(false);
  const [viewingEvent, setViewingEvent] = useState<Event | null>(null);
  const [viewingGroupDetails, setViewingGroupDetails] = useState<Chat | null>(null);
  const [viewingGroupFeedId, setViewingGroupFeedId] = useState<string | null>(null);
  const [viewingChatId, setViewingChatId] = useState<string | null>(null);
  const [viewingVisitDetails, setViewingVisitDetails] = useState<Visit | null>(null); // To see people in a visit
  const [viewingVisitDiscussionChatId, setViewingVisitDiscussionChatId] = useState<string | null>(null);
  const [viewingVisitDiscussionName, setViewingVisitDiscussionName] = useState<string>('');
  const [viewingVisitDiscussionMembers, setViewingVisitDiscussionMembers] = useState<any[]>([]);
    const [recentVisits, setRecentVisits] = useState<Visit[]>([]);
    const [visitsLoading, setVisitsLoading] = useState(false);
    const [activeVisitId, setActiveVisitId] = useState<string | null>(null);
    const [visitGroup, setVisitGroup] = useState<{ chat: any; memberCount: number; members: any[] } | null>(null);
    const dwellRef = useRef<{ center: { latitude: number; longitude: number }; startTime: number } | null>(null);
    const lastLocationPushAt = useRef<number | null>(null);
    const isCheckingInRef = useRef(false);

  // Real connections & user discovery
  const [realConnections, setRealConnections] = useState<User[]>([]);
  const [newChatUsers, setNewChatUsers] = useState<User[]>([]);
  const [newChatSearch, setNewChatSearch] = useState('');
  const [connectStatus, setConnectStatus] = useState<Record<string, string | null>>({});
  const [connectMeta, setConnectMeta] = useState<Record<string, { connectionId: string | null; isRequester: boolean }>>({});

  // Notifications
  const [notificationCount, setNotificationCount] = useState(0);
  const [messageCount, setMessageCount] = useState(0);
  const [showNotificationsPanel, setShowNotificationsPanel] = useState(false);

  // Overlays
  const [showNewChatOverlay, setShowNewChatOverlay] = useState(false);
  const [showNewCommunityOverlay, setShowNewCommunityOverlay] = useState(false);

  // Search
  const [searchResults, setSearchResults] = useState<React.ReactNode>(null);
  const [allChats, setAllChats] = useState<Chat[]>([]); // Need access to chats for search

  // Creation States
  const [createTopic, setCreateTopic] = useState('');
  const [createDesc, setCreateDesc] = useState('');
  const [createDate, setCreateDate] = useState('');
  const [createTime, setCreateTime] = useState('');
  const [createDuration, setCreateDuration] = useState('');
  const [createLocation, setCreateLocation] = useState('');
  const [createMinRating, setCreateMinRating] = useState(0);
  const [createInvitees, setCreateInvitees] = useState<string[]>([]);
  const [showLocPicker, setShowLocPicker] = useState(false);
  const [invitePickerOpen, setInvitePickerOpen] = useState(false);
  const [newCommunityName, setNewCommunityName] = useState('');
  const [newCommunityDesc, setNewCommunityDesc] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const createEventImageRef = useRef<HTMLInputElement>(null);
  const [createEventImageFile, setCreateEventImageFile] = useState<File | null>(null);
  const [createEventImagePreview, setCreateEventImagePreview] = useState<string | null>(null);
  const [isPublishingEvent, setIsPublishingEvent] = useState(false);

  const closeTransientPanels = useCallback(() => {
    setShowNotificationsPanel(false);
    setShowSettings(false);
    setShowNewChatOverlay(false);
    setShowNewCommunityOverlay(false);
    setViewingConnectionsOf(null);
    setViewingChildProfile(null);
    setViewingProfile(null);
    setIsCreatingEvent(false);
    setViewingEvent(null);
    setViewingGroupDetails(null);
    setViewingGroupFeedId(null);
    setViewingChatId(null);
    setViewingVisitDetails(null);
    setViewingVisitDiscussionChatId(null);
    setViewingVisitDiscussionName('');
    setViewingVisitDiscussionMembers([]);
    setShowLocPicker(false);
    setInvitePickerOpen(false);
  }, []);

  const handleTabChange = useCallback((tab: string) => {
    closeTransientPanels();
    if (tab !== 'notifications') {
      setLastNonNotificationTab(tab);
    }
    setActiveTab(tab);
  }, [closeTransientPanels]);

  const handleOpenNotifications = useCallback(() => {
    if (activeTab !== 'notifications') {
      setLastNonNotificationTab(activeTab);
    }
    closeTransientPanels();
    setActiveTab('notifications');
    setShowNotificationsPanel(true);
  }, [activeTab, closeTransientPanels]);

  const handleCloseNotifications = useCallback(() => {
    setShowNotificationsPanel(false);
    if (activeTab === 'notifications') {
      setActiveTab(lastNonNotificationTab);
    }
  }, [activeTab, lastNonNotificationTab]);

  const fetchEvents = async () => {
    console.log('[App] fetchEvents called');
    try {
      const data: any[] = await apiClient.get('/events');
      console.log('[App] fetchEvents got', data?.length, 'events');
      // Normalise to match the Event type shape (startTime->time, locationName->location, imageUrl->image)
      const normalised = data.map((e: any) => ({
        ...e,
        time: e.startTime || e.time,
        location: e.locationName || e.formattedAddress || e.location || '',
        image: e.imageUrl || e.image || null,
        duration: e.durationMinutes ? `${e.durationMinutes} min` : (e.duration || ''),
      }));
      setEvents(normalised);
    } catch (error) {
      console.error('Error fetching events:', error);
    }
  };

    const fetchRecentVisits = async () => {
        try {
            setVisitsLoading(true);
            const data: any[] = await apiClient.get('/visits/recent');
            const normalized: Visit[] = (data || []).map((v: any) => ({
                id: v.id,
                placeName: v.placeName || 'Visited Place',
                timestamp: v.checkInTime || v.createdAt || new Date().toISOString(),
                endTime: v.checkOutTime || undefined,
                description: v.formattedAddress || '',
                category: v.category || 'Visited',
                attendees: [],
                groups: [],
                latitude: v.latitude,
                longitude: v.longitude,
                placeId: v.placeId,
                formattedAddress: v.formattedAddress,
                checkInTime: v.checkInTime,
                checkOutTime: v.checkOutTime,
            }));
            setRecentVisits(normalized);
        } catch (error) {
            console.error('Error fetching recent visits:', error);
        } finally {
            setVisitsLoading(false);
        }
    };

    const loadNearbyPeople = async (visit: Visit) => {
        try {
            const people: any[] = await apiClient.get(`/visits/${visit.id}/nearby`);
            setViewingVisitDetails({
                ...visit,
                attendees: (people || []).map((p: any) => ({
                    id: p.id,
                    name: p.name,
                    avatar: p.avatar || 'https://picsum.photos/200',
                    bio: p.bio || '',
                    interests: [],
                    profession: p.profession || '',
                    distanceMeters: p.distanceMeters,
                })),
            });
        } catch (error) {
            console.error('Error loading nearby people:', error);
        }
    };

  // Auto-refresh connection status whenever a profile is opened
  useEffect(() => {
    if (viewingProfile) loadConnectionStatus(viewingProfile.id);
  }, [viewingProfile?.id]);

  useEffect(() => {
    if (viewingChildProfile) loadConnectionStatus(viewingChildProfile.id);
  }, [viewingChildProfile?.id]);

  useEffect(() => {
    if (!authUser || !authReady) return; // don't fetch until logged in and token is ready
    fetchEvents();
    // Let the AI chatbot trigger data refreshes after write actions (create event, check-in, etc.)
    const unsubRefresh = aiChatStore.onDataRefresh(() => {
      console.log('[App] onDataRefresh callback fired');
      fetchEvents();
      fetchRecentVisits();
    });
    // Load real connections
    chatService.getMyConnections().then(setRealConnections).catch(() => {});
    // Load unread notification count
    chatService.getUnreadNotificationCount().then(setNotificationCount).catch(() => {});
    // Load unread messaging count (number of conversations with unread messages)
    chatService.getUnreadConversationCount().then(setMessageCount).catch(() => {});
    // Listen for real-time notifications via socket
    const unsubNotif = chatService.onNotification(() => {
      setNotificationCount(prev => prev + 1);
    });
    // Subscribe globally to chats for search purposes
    const unsubscribe = chatService.subscribeChats(setAllChats);
    return () => { unsubscribe(); unsubNotif(); unsubRefresh(); };
  }, [authUser]);

  useEffect(() => {
    setMessageCount(allChats.filter(chat => (chat.unread ?? 0) > 0).length);
  }, [allChats]);

    useEffect(() => {
        if (!authUser || activeTab !== 'events') return;
        fetchEvents();
    }, [authUser, activeTab]);

    useEffect(() => {
        if (!authUser || activeTab !== 'visits') return;
        fetchRecentVisits();
    }, [authUser, activeTab]);

    useEffect(() => {
        if (!authUser || activeTab !== 'visits') return;
        if (!navigator.geolocation) return;

        const watchId = navigator.geolocation.watchPosition(
            async (position) => {
                const now = Date.now();
                const latitude = position.coords.latitude;
                const longitude = position.coords.longitude;

                const minIntervalMs = 30 * 1000; // push every 30 s while on visits tab
                const intervalOk = !lastLocationPushAt.current || now - lastLocationPushAt.current >= minIntervalMs;
                if (intervalOk) {
                    try {
                        await apiClient.put('/users/location', { latitude, longitude });
                        lastLocationPushAt.current = now;
                    } catch (error) {
                        console.error('Failed to push location:', error);
                    }
                }

                if (!dwellRef.current) {
                    dwellRef.current = { center: { latitude, longitude }, startTime: now };
                    return;
                }

                const distanceMeters = haversineMeters(
                    dwellRef.current.center.latitude,
                    dwellRef.current.center.longitude,
                    latitude,
                    longitude,
                );

                const dwellRadiusMeters = 50;
                const minDurationMs = 10 * 60 * 1000; // 10 minutes

                if (distanceMeters <= dwellRadiusMeters) {
                    const duration = now - dwellRef.current.startTime;
                    if (duration >= minDurationMs && !activeVisitId && !isCheckingInRef.current) {
                        isCheckingInRef.current = true;
                        try {
                            const visit: any = await apiClient.post('/visits/checkin', {
                                placeName: 'Visited Place',
                                latitude,
                                longitude,
                                category: 'visited',
                                checkInTime: new Date(dwellRef.current.startTime).toISOString(),
                                skipVerification: true,
                            });
                            setActiveVisitId(visit?.id ?? null);
                            fetchRecentVisits();
                            // Create/update location group
                            if (visit?.id) {
                                try {
                                    const group = await apiClient.post<any>(`/visits/${visit.id}/group`);
                                    setVisitGroup(group);
                                } catch (e) {
                                    console.error('Failed to create visit group:', e);
                                }
                            }
                        } catch (error) {
                            console.error('Failed to check in:', error);
                        } finally {
                            isCheckingInRef.current = false;
                        }
                    } else if (duration >= minDurationMs && activeVisitId) {
                        // Refresh group members periodically while still at location
                        try {
                            const group = await apiClient.post<any>(`/visits/${activeVisitId}/group`);
                            setVisitGroup(group);
                        } catch {}
                    }
                    return;
                }

                if (activeVisitId) {
                    try {
                        await apiClient.post(`/visits/${activeVisitId}/checkout`);
                    } catch (error) {
                        console.error('Failed to check out:', error);
                    }
                    setActiveVisitId(null);
                    setVisitGroup(null);
                    fetchRecentVisits();
                }

                dwellRef.current = { center: { latitude, longitude }, startTime: now };
            },
            (error) => {
                console.error('Geolocation error:', error);
            },
            {
                enableHighAccuracy: true,
                maximumAge: 10000,
                timeout: 15000,
            },
        );

        return () => navigator.geolocation.clearWatch(watchId);
    }, [authUser, activeTab, activeVisitId]);

  const openVisitDiscussion = useCallback((chatId: string, rawName?: string, members: any[] = []) => {
      const cleanedName = (rawName ?? 'Discussion').replace(/^[^\w]+\s*/u, '');
      setViewingChatId(null);
      setViewingGroupFeedId(null);
      setViewingVisitDiscussionChatId(chatId);
      setViewingVisitDiscussionName(cleanedName);
      setViewingVisitDiscussionMembers(members);
  }, []);

  // ── Auth Gate ──────────────────────────────────────────────────────────────
  if (!authUser || !authReady) {
    if (!authReady && webAuthService.getUser()) {
      // Show a brief loading state while refreshing the token
      return <div className="flex items-center justify-center h-screen bg-white"><span className="text-gray-400">Loading...</span></div>;
    }
    return authScreen === 'login'
      ? <LoginScreen onLogin={handleLogin} onNavigateRegister={() => setAuthScreen('register')} />
      : <RegisterScreen onRegister={handleLogin} onNavigateLogin={() => setAuthScreen('login')} />;
  }
  const currentUser: User = authUserToUser(authUser);

  const handleViewProfile = (user: User) => {
      // Logic to support "Back button flow on Connections screen"
      // If we are currently viewing the connections list, we open the profile as a "child" profile
      // so when we close it, we reveal the connections list again.
      if (viewingConnectionsOf) {
        setViewingProfile(user);
      } 
      else {
        setViewingChildProfile(user);
      }
  };

  const handleStartChat = async (user: User) => {
      if (!user?.id) {
        alert('Unable to start chat: user id is missing.');
        return;
      }
      try {
        const chatId = await chatService.startDirectChat(user);
        setViewingChatId(chatId);

        // Clear all other overlays to focus on chat
        setViewingChildProfile(null);
        setViewingConnectionsOf(null);
        setViewingProfile(null);
        setViewingGroupDetails(null);
        setViewingGroupFeedId(null);
        setViewingVisitDiscussionChatId(null);
        setViewingEvent(null);
        setViewingVisitDetails(null);
        setShowNewChatOverlay(false);
        setActiveTab('chat');
      } catch (err: any) {
        alert(err?.message || 'Unable to open chat right now.');
      }
  };

  const handleOpenChatProfile = async (chat: Chat) => {
      const otherUserId = chat.otherUserId;
      if (!otherUserId) {
          alert('Profile unavailable for this chat right now.');
          return;
      }

      try {
          const raw: any = await apiClient.get(`/users/${otherUserId}`);
          if (!raw?.id) {
              alert('Unable to load profile right now.');
              return;
          }
          handleViewProfile({
              id: raw.id,
              name: raw.name ?? chat.name,
              avatar: raw.avatar ?? chat.avatar ?? 'https://picsum.photos/200',
              bio: raw.bio ?? '',
              interests: raw.interests ? Object.keys(raw.interests) : [],
              interestRatings: raw.interests ?? {},
              profession: raw.profession ?? undefined,
              age: raw.age ?? undefined,
              connectionsCount: raw.connectionsCount ?? 0,
          });
      } catch {
          alert('Unable to open profile right now.');
      }
  };

  const handleConnect = async (user: User) => {
      const current = connectStatus[user.id];
      if (current === 'pending') { alert('Connection request already sent.'); return; }
      if (current === 'accepted') { alert('You are already connected.'); return; }
      try {
          const conn = await chatService.sendConnectionRequest(user.id);
          setConnectStatus(prev => ({ ...prev, [user.id]: 'pending' }));
          setConnectMeta(prev => ({ ...prev, [user.id]: { connectionId: conn?.id ?? null, isRequester: true } }));
          alert(`Connection request sent to ${user.name}!`);
      } catch (err: any) {
          if (err.message?.includes('already exists')) {
              // Refresh from server so we get the real connectionId
              const result = await chatService.getConnectionStatus(user.id);
              setConnectStatus(prev => ({ ...prev, [user.id]: result.status }));
              setConnectMeta(prev => ({ ...prev, [user.id]: { connectionId: result.connectionId, isRequester: result.isRequester } }));
              alert('Connection request already sent.');
          } else {
              alert(err.message || 'Failed to send connection request.');
          }
      }
  };

  const handleAcceptConnection = async (userId: string, connectionId: string) => {
      try {
          await chatService.acceptConnection(connectionId);
          setConnectStatus(prev => ({ ...prev, [userId]: 'accepted' }));
          setConnectMeta(prev => ({ ...prev, [userId]: { connectionId, isRequester: false } }));
          chatService.getMyConnections().then(setRealConnections).catch(() => {});
          alert('Connection accepted!');
      } catch (err: any) {
          alert(err.message || 'Failed to accept connection.');
      }
  };

  const handleDeclineConnection = async (userId: string, connectionId: string) => {
      try {
          await chatService.declineConnection(connectionId);
          setConnectStatus(prev => ({ ...prev, [userId]: 'declined' }));
      } catch (err: any) {
          alert(err.message || 'Failed to decline connection.');
      }
  };

  const loadConnectionStatus = async (userId: string) => {
      try {
          const result = await chatService.getConnectionStatus(userId);
          setConnectStatus(prev => ({ ...prev, [userId]: result.status }));
          setConnectMeta(prev => ({ ...prev, [userId]: { connectionId: result.connectionId, isRequester: result.isRequester } }));
      } catch {
          // silently ignore
      }
  };

  const handleCreateCommunity = async () => {
      if(!newCommunityName.trim()) return;
      const id = await chatService.createGroup(newCommunityName, newCommunityDesc);
      setViewingChatId(null);
      setViewingVisitDiscussionChatId(null);
      setViewingGroupFeedId(id);
      setShowNewCommunityOverlay(false);
      setNewCommunityName('');
      setNewCommunityDesc('');
      setActiveTab('chat');
  };
  
  const handleCreateEventFromGroup = () => {
      // Do NOT clear viewingGroupDetails so back button works
      setIsCreatingEvent(true);
  };

  const handleVisitClick = (visit: Visit) => {
      setViewingVisitDetails(visit);
      loadNearbyPeople(visit);
  };

  const getVisibleAttendeesCount = () => {
      if (subscriptionTier === 'pro') return 1000;
      if (subscriptionTier === 'basic') return 10;
      return 5;
  };

  const handleSearch = async (query: string) => {
      if (!query.trim()) {
          setSearchResults(null);
          return;
      }
      const lowerQ = query.toLowerCase();
      
      const matchedEvents = MOCK_EVENTS.filter(e => e.title.toLowerCase().includes(lowerQ));
      const matchedGroups = allChats.filter(c => c.type === 'group' && c.name.toLowerCase().includes(lowerQ));

      const renderResults = (people: User[]) => {
          const filteredPeople = people.filter(p => p.id !== authUser?.id);
          setSearchResults(
              <div className="p-2 space-y-2">
                  {matchedEvents.length > 0 && (
                      <div>
                          <h4 className="text-xs font-bold text-gray-500 uppercase px-2 mb-1">Events</h4>
                          {matchedEvents.map(e => (
                              <div key={e.id} onClick={() => { setViewingEvent(e); setSearchResults(null); }} className="p-2 hover:bg-gray-50 rounded cursor-pointer flex items-center">
                                  <span className="mr-2">📅</span> <span className="text-sm text-gray-800">{e.title}</span>
                              </div>
                          ))}
                      </div>
                  )}
                  {matchedGroups.length > 0 && (
                      <div>
                          <h4 className="text-xs font-bold text-gray-500 uppercase px-2 mb-1">Communities</h4>
                          {matchedGroups.map(g => (
                              <div key={g.id} onClick={() => { 
                                  setViewingChatId(null);
                                  setViewingVisitDiscussionChatId(null);
                                  setViewingGroupFeedId(g.id); 
                                  setSearchResults(null); 
                              }} className="p-2 hover:bg-gray-50 rounded cursor-pointer flex items-center">
                                  <img src={g.avatar} className="w-6 h-6 rounded-full mr-2"/> <span className="text-sm text-gray-800">{g.name}</span>
                              </div>
                          ))}
                      </div>
                  )}
                  {filteredPeople.length > 0 && (
                      <div>
                           <h4 className="text-xs font-bold text-gray-500 uppercase px-2 mb-1">People</h4>
                           {filteredPeople.map(p => (
                              <div key={p.id} onClick={() => { handleViewProfile(p); setSearchResults(null); }} className="p-2 hover:bg-gray-50 rounded cursor-pointer flex items-center">
                                  <img src={p.avatar} className="w-6 h-6 rounded-full mr-2"/> <span className="text-sm text-gray-800">{p.name}</span>
                              </div>
                          ))}
                      </div>
                  )}
                  {matchedEvents.length === 0 && filteredPeople.length === 0 && matchedGroups.length === 0 && (
                      <div className="p-4 text-center text-sm text-gray-500">No results found.</div>
                  )}
              </div>
          );
      };

      // Show events & groups immediately; fetch real users async
      renderResults([]);
      try {
          const people = await chatService.searchUsers(query);
          renderResults(people);
      } catch {
          // keep showing without people
      }
  };

  const handleUploadClick = () => {
      fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !authUser) return;
      try {
          const formData = new FormData();
          formData.append('avatar', file);
          const updated: any = await apiClient.upload(`/users/${authUser.id}/avatar`, formData);
          if (updated?.avatar) {
              // Add to photos array too so the profile photo grid updates
              const existingPhotos: string[] = webAuthService.getUser()?.photos || [];
              const newPhotos = existingPhotos.includes(updated.avatar)
                  ? existingPhotos
                  : [...existingPhotos, updated.avatar];
              webAuthService.updateStoredUser({ avatar: updated.avatar, photos: newPhotos });
              setAuthUser(webAuthService.getUser());
          }
          alert('Photo uploaded successfully!');
      } catch (err: any) {
          alert(err.message || 'Failed to upload photo');
      }
      e.target.value = '';
  };

  // formatChatTime is defined at module level (above App)

  // --- SCREENS ---

  const AIAgentTab = () => {
    const [messages, setMessages] = useState<Message[]>(aiChatStore.getMessages());
    const [isLoading, setIsLoading] = useState(false);
    const [inputText, setInputText] = useState('');
    const [suggestions, setSuggestions] = useState<string[]>(aiChatStore.getLastSuggestions());
    const [showEventForm, setShowEventForm] = useState(aiChatStore.isEventFormVisible());
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const currentUserId = currentUser?.id ?? 'me';

    useEffect(() => {
      const unsub = aiChatStore.subscribe((msgs, typing) => {
        setMessages(msgs);
        setIsLoading(typing);
        setSuggestions(aiChatStore.getLastSuggestions());
        setShowEventForm(aiChatStore.isEventFormVisible());
      });
      return unsub;
    }, []);

    useEffect(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isLoading]);

    const handleSend = async (text: string) => {
      if (!text.trim()) return;
      setInputText('');
      await aiChatStore.sendMessage(text, currentUserId);
    };

    const pendingAction = aiChatStore.getPendingAction();

    return (
      <div className="flex flex-col flex-1 h-full bg-gradient-to-b from-blue-50/50 to-white min-h-0">
        {/* Chat Header */}
        <div className="flex items-center gap-3 px-4 py-3 bg-white border-b border-gray-100 flex-shrink-0">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center flex-shrink-0">
            <span className="text-white text-xs font-bold">AI</span>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-gray-900">Triber AI Assistant</h3>
            <p className="text-[11px] text-green-500 font-medium">Online</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((msg) => {
            const isAi = msg.senderId === 'ai';
            return (
              <div key={msg.id} className={`flex items-end gap-2 ${isAi ? 'justify-start' : 'justify-end'}`}>
                {isAi && (
                  <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center flex-shrink-0 mb-0.5">
                    <span className="text-white text-[10px] font-bold">AI</span>
                  </div>
                )}
                <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${isAi ? 'bg-white text-gray-800 border border-gray-100 rounded-bl-sm' : 'bg-blue-600 text-white rounded-br-sm'}`}>
                  <div className="whitespace-pre-wrap leading-relaxed">{msg.text}</div>
                </div>
              </div>
            );
          })}

          {/* Inline event creation form */}
          {showEventForm && (
            <InlineEventForm
              defaults={aiChatStore.getEventFormDefaults()}
              onSubmit={(data, img) => aiChatStore.submitEventForm(data, img)}
              onCancel={() => aiChatStore.hideEventForm()}
            />
          )}

          {/* Pending action confirmation card (non-event write actions) */}
          {pendingAction && (
            <div className="bg-white border-2 border-blue-200 rounded-xl p-4 shadow-sm mx-2">
              <p className="text-xs font-semibold text-gray-700 mb-1">⚡ Action: {pendingAction.action.type}</p>
              <p className="text-xs text-gray-500 mb-3">{JSON.stringify(pendingAction.action.params)}</p>
              <div className="flex gap-2">
                <button onClick={() => aiChatStore.declineAction()} className="flex-1 text-xs py-2 rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200 font-medium">Decline</button>
                <button onClick={() => aiChatStore.approveAction()} className="flex-1 text-xs py-2 rounded-full bg-blue-600 text-white hover:bg-blue-700 font-medium">Confirm</button>
              </div>
            </div>
          )}

          {isLoading && (
            <div className="flex items-end gap-2">
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center flex-shrink-0">
                <span className="text-white text-[10px] font-bold">AI</span>
              </div>
              <div className="bg-white border border-gray-100 rounded-xl rounded-bl-sm px-3 py-2 flex items-center gap-1">
                <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" />
                <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
        <div className="p-3 border-t border-gray-100 bg-white safe-pb">
          <div className="flex gap-2 overflow-x-auto no-scrollbar mb-3 px-1">
             {suggestions.map(s => <button key={s} onClick={() => handleSend(s)} className="whitespace-nowrap text-[11px] px-3 py-1.5 rounded-full bg-blue-50 text-blue-600 border border-blue-200 hover:bg-blue-100 transition-colors flex-shrink-0 font-medium">{s}</button>)}
          </div>
          <div className="flex items-center gap-2 bg-gray-50 rounded-full px-4 py-2 border border-gray-200 focus-within:border-blue-300 transition-colors">
            <input type="text" className="flex-1 bg-transparent outline-none text-sm text-gray-800 placeholder-gray-400" placeholder="Ask AI anything..." value={inputText} onChange={(e) => setInputText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSend(inputText)} disabled={!!pendingAction || showEventForm} />
            <button onClick={() => handleSend(inputText)} disabled={!inputText.trim() || !!pendingAction || showEventForm} className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors flex-shrink-0 ${inputText.trim() && !pendingAction ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-gray-200 text-gray-400'}`}>
              <svg className="w-4 h-4 transform rotate-90" fill="currentColor" viewBox="0 0 20 20">
                <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    );
  };

  const VisitsTab = () => {
      const liveVisit = recentVisits.find((v) => !v.checkOutTime);
      const [isManualCheckingIn, setIsManualCheckingIn] = useState(false);
      const [checkinError, setCheckinError] = useState('');

      const handleManualCheckin = async () => {
          setIsManualCheckingIn(true);
          setCheckinError('');
          try {
              // 1. Get coordinates — try high accuracy, fall back to low accuracy, then IP
              let latitude: number | null = null;
              let longitude: number | null = null;
              const getPosition = (highAccuracy: boolean): Promise<GeolocationPosition> =>
                  new Promise((res, rej) =>
                      navigator.geolocation.getCurrentPosition(res, rej, {
                          enableHighAccuracy: highAccuracy,
                          timeout: 20000,   // 20 s — enough time for the permission dialog
                          maximumAge: 0,    // always get a fresh position
                      })
                  );
              try {
                  const pos = await getPosition(true);
                  latitude = pos.coords.latitude;
                  longitude = pos.coords.longitude;
              } catch {
                  try {
                      // Low accuracy fallback (WiFi/cell)
                      const pos = await getPosition(false);
                      latitude = pos.coords.latitude;
                      longitude = pos.coords.longitude;
                  } catch (geoErr: any) {
                      if (geoErr?.code === 1) {
                          setCheckinError('Location permission denied. Please allow location access in your browser settings.');
                          return;
                      }
                      // IP-based fallback
                      try {
                          const ipRes = await fetch('https://ip-api.com/json/?fields=lat,lon,city,regionName');
                          const ipData = await ipRes.json();
                          if (ipData.lat && ipData.lon) {
                              latitude = ipData.lat;
                              longitude = ipData.lon;
                          }
                      } catch {}
                  }
              }

              if (latitude === null || longitude === null) {
                  setCheckinError('Could not detect your location. Please allow location access and try again.');
                  return;
              }

              // 2. Reverse geocode using OpenStreetMap Nominatim
              let placeName = 'Current Location';
              if (latitude !== 0 || longitude !== 0) {
                  try {
                      const geoRes = await fetch(
                          `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json&addressdetails=1`,
                          { headers: { 'Accept-Language': 'en' } }
                      );
                      const data = await geoRes.json();
                      placeName =
                          data.name ||
                          (data.address?.road && data.address?.suburb
                              ? `${data.address.road}, ${data.address.suburb}`
                              : data.address?.road || data.display_name?.split(',')[0]) ||
                          'Current Location';
                  } catch {}
              }

              // 3. Check in with the resolved place name
              const visit: any = await apiClient.post('/visits/checkin', {
                  placeName,
                  latitude,
                  longitude,
                  category: 'visited',
                  checkInTime: new Date().toISOString(),
                  skipVerification: true,
              });
              setActiveVisitId(visit?.id ?? null);
              fetchRecentVisits();
              if (visit?.id) {
                  try {
                      const group = await apiClient.post<any>(`/visits/${visit.id}/group`);
                      setVisitGroup(group);
                  } catch {}
              }
          } catch (e: any) {
              // If it's an auth error, let the logout event handle redirect
              if (e?.message?.includes('Session expired') || e?.message?.includes('log in')) return;
              console.error('Check-in error:', e);
              setCheckinError(`Check-in failed: ${e?.message || 'Unknown error'}`);
          } finally {
              setIsManualCheckingIn(false);
          }
      };

      const handleCheckout = async () => {
          if (!activeVisitId) return;
          try {
              await apiClient.post(`/visits/${activeVisitId}/checkout`);
          } catch {}
          setActiveVisitId(null);
          setVisitGroup(null);
          fetchRecentVisits();
      };

      return (
          <div className="flex flex-col flex-1 h-full bg-gray-50 min-h-0">
              <div className="flex-1 overflow-y-auto p-4 space-y-6 pt-6">

                  {/* Location Group Card — pinned at top when group exists */}
                  {visitGroup && visitGroup.chat && (
                    <div className="bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl p-5 text-white shadow-md">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <span className="text-2xl">👥</span>
                          <div>
                            <p className="text-xs font-bold uppercase tracking-widest opacity-80">Location Group</p>
                            <h3 className="font-bold text-lg leading-tight">{visitGroup.chat.name}</h3>
                          </div>
                        </div>
                        <span className="bg-white/20 text-white text-sm font-bold px-3 py-1 rounded-full">
                          {visitGroup.memberCount} {visitGroup.memberCount === 1 ? 'person' : 'people'}
                        </span>
                      </div>
                      <div className="flex -space-x-2 mb-4">
                        {visitGroup.members.slice(0, 6).map((m: any) => {
                          const avatarUrl = m.avatar || `https://picsum.photos/seed/${m.id || 'default'}/200`;
                          return (
                            <img key={m.id} src={avatarUrl} className="w-8 h-8 rounded-full border-2 border-white object-cover" alt={m.name} />
                          );
                        })}
                        {visitGroup.memberCount > 6 && (
                          <div className="w-8 h-8 rounded-full border-2 border-white bg-white/30 flex items-center justify-center text-xs font-bold text-white">
                            +{visitGroup.memberCount - 6}
                          </div>
                        )}
                      </div>
                      <button
                        onClick={() => openVisitDiscussion(visitGroup.chat.id, visitGroup.chat.name, visitGroup.members ?? [])}
                        className="w-full bg-white text-indigo-600 font-bold py-2 rounded-xl text-sm hover:bg-indigo-50 transition-colors"
                      >
                        Open Group Chat →
                      </button>
                    </div>
                  )}

                  {/* Manual Check-in UI — shown when no active visit */}
                  {!liveVisit && (
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                      <button
                        onClick={handleManualCheckin}
                        disabled={isManualCheckingIn}
                        className="w-full p-5 flex flex-col items-center gap-2 hover:bg-gray-50 transition-colors disabled:opacity-60"
                      >
                        {isManualCheckingIn ? (
                          <>
                            <span className="text-3xl animate-pulse">📍</span>
                            <span className="text-base font-bold text-gray-800">Detecting your location...</span>
                            <span className="text-sm text-gray-400">Getting place name</span>
                          </>
                        ) : (
                          <>
                            <span className="text-3xl">📍</span>
                            <span className="text-base font-bold text-gray-800">Check In Here</span>
                            <span className="text-sm text-gray-400">Auto-detects your location & place name</span>
                          </>
                        )}
                      </button>
                      {checkinError && (
                        <p className="px-5 pb-4 text-xs text-red-500 text-center">{checkinError}</p>
                      )}
                    </div>
                  )}

                  {/* Live Location Card */}
                  {liveVisit && (
                    <div 
                        onClick={() => handleVisitClick(liveVisit)}
                        className="bg-white p-5 rounded-2xl shadow-sm border border-blue-100 relative overflow-hidden cursor-pointer active:scale-[0.98] transition-transform"
                    >
                         <div className="absolute top-0 right-0 w-20 h-20 bg-blue-50 rounded-bl-full -mr-4 -mt-4 opacity-50"></div>
                        <div className="flex items-start justify-between relative z-10">
                            <div>
                                <div className="flex items-center space-x-2 mb-1">
                                    <span className="relative flex h-3 w-3">
                                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                                        <span className="relative inline-flex rounded-full h-3 w-3 bg-blue-500"></span>
                                    </span>
                                    <span className="text-xs font-bold text-blue-600 uppercase tracking-wide">Live Now</span>
                                </div>
                                <h2 className="text-xl font-bold text-gray-900">{liveVisit.placeName}</h2>
                                <p className="text-sm text-gray-500">{liveVisit.description || liveVisit.formattedAddress || 'Nearby area'}</p>
                            </div>
                            <div className="bg-blue-50 p-2 rounded-lg text-blue-600">
                                <span className="text-xs font-bold block text-center">{visitGroup?.memberCount ?? '—'}</span>
                                <span className="text-[10px] uppercase">People</span>
                            </div>
                        </div>
                        <div className="mt-4 pt-4 border-t flex justify-between items-center">
                            <div className="text-blue-600 text-sm font-medium flex items-center">
                                See nearby people <span className="ml-1">→</span>
                            </div>
                            <button
                              onClick={(e) => { e.stopPropagation(); handleCheckout(); }}
                              className="text-xs text-red-500 font-semibold border border-red-200 rounded-lg px-3 py-1 hover:bg-red-50 transition-colors"
                            >
                              Check Out
                            </button>
                        </div>
                    </div>
                  )}

                  {/* Past Visits List */}
                  <div>
                      <h3 className="text-sm font-bold text-gray-500 mb-3 uppercase tracking-wider">Recent Visits</h3>
                      <div className="bg-white rounded-xl shadow-sm divide-y">
                          {visitsLoading && (
                            <div className="p-4 text-sm text-gray-500">Loading visits...</div>
                          )}
                          {!visitsLoading && recentVisits.length === 0 && (
                            <div className="p-4 text-sm text-gray-500">No visits in the last 24 hours.</div>
                          )}
                          {recentVisits.map(visit => (
                              <div key={visit.id} onClick={() => handleVisitClick(visit)} className="p-4 flex items-center justify-between active:bg-gray-50 transition-colors cursor-pointer">
                                  <div className="flex items-center space-x-3">
                                      <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center text-xl">📍</div>
                                      <div>
                                          <p className="font-medium text-sm text-gray-900">{visit.placeName}</p>
                                          <p className="text-xs text-gray-500">{new Date(visit.timestamp).toLocaleTimeString()} • tap for nearby people</p>
                                      </div>
                                  </div>
                              </div>
                          ))}
                      </div>
                  </div>
              </div>
          </div>
      );
  }

  const ChatTabPlaceholder = null; // ChatTab is now defined at module level — see top of file

  const EventsTab = () => {
      const [eventTab, setEventTab] = useState<'suggested' | 'my_upcoming' | 'my_past'>('suggested');
      
      const now = new Date();
      const upcomingEvents = events.filter(e => new Date(e.time) > now);
      const pastEvents = events.filter(e => new Date(e.time) <= now);
      
      const displayedEvents = eventTab === 'suggested' ? events : (eventTab === 'my_upcoming' ? upcomingEvents : pastEvents);

      return (
          <div className="flex flex-col flex-1 h-full bg-gray-50 min-h-0">
               <div className="px-4 py-3 bg-white border-b sticky top-0 z-10 shadow-sm flex items-center justify-between pt-4">
                  <div className="flex space-x-4 text-sm font-medium text-gray-500 pb-0.5 overflow-x-auto no-scrollbar flex-1 mr-2">
                      <button onClick={() => setEventTab('suggested')} className={`whitespace-nowrap ${eventTab === 'suggested' ? 'text-black border-b-2 border-black pb-2' : 'pb-2'}`}>Suggested</button>
                      <button onClick={() => setEventTab('my_upcoming')} className={`whitespace-nowrap ${eventTab === 'my_upcoming' ? 'text-black border-b-2 border-black pb-2' : 'pb-2'}`}>Upcoming</button>
                      <button onClick={() => setEventTab('my_past')} className={`whitespace-nowrap ${eventTab === 'my_past' ? 'text-black border-b-2 border-black pb-2' : 'pb-2'}`}>Past</button>
                  </div>
                  <button onClick={() => setIsCreatingEvent(true)} className="text-blue-600 text-sm font-medium hover:bg-blue-50 px-3 py-1 rounded-full transition-colors whitespace-nowrap">+ Create</button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {displayedEvents.length === 0 && (
                      <div className="text-center text-gray-400 mt-10">No events yet. Be the first to create one!</div>
                  )}
                  {displayedEvents.map(event => (
                      <div key={event.id} className="bg-white rounded-xl shadow-sm overflow-hidden flex flex-col cursor-pointer relative">
                          <div className="h-32 relative" onClick={() => setViewingEvent(event)}>
                              <img src={event.image || `https://picsum.photos/seed/${event.id}/800/400`} className="w-full h-full object-cover" alt="cover" />
                              <div className="absolute bottom-2 left-3 bg-white/90 backdrop-blur-sm px-2 py-1 rounded text-xs font-bold text-blue-900">{event.category}</div>
                          </div>
                          <div className="p-4" onClick={() => setViewingEvent(event)}>
                              <h3 className="font-bold text-gray-900 text-lg">{event.title}</h3>
                              <p className="text-sm text-gray-500 mt-1">🕒 {new Date(event.time).toLocaleTimeString([], {hour:'numeric', minute:'2-digit'})} {event.duration && `• ${event.duration}`}</p>
                              <p className="text-sm text-gray-500 mt-1">📍 {event.location}</p>
                          </div>
                          <button
                              onClick={async (e) => {
                                  e.stopPropagation();
                                  if (!confirm('Delete this event?')) return;
                                  try {
                                      await apiClient.delete(`/events/${event.id}`);
                                      fetchEvents();
                                  } catch (err: any) {
                                      alert(err.message || 'Failed to delete event');
                                  }
                              }}
                              className="absolute top-2 right-2 bg-white/90 backdrop-blur-sm hover:bg-red-50 text-red-500 rounded-full w-8 h-8 flex items-center justify-center shadow-sm transition-colors"
                              title="Delete event"
                          >
                              🗑
                          </button>
                      </div>
                  ))}
              </div>
          </div>
      )
  }

  const ProfileTab = () => {
      const user = currentUser!;
      const [isEditing, setIsEditing] = useState(false);
      const [editName, setEditName] = useState(user.name);
      const [editProfession, setEditProfession] = useState(user.profession);
      const [editBio, setEditBio] = useState(user.bio);
      const [photos, setPhotos] = useState<string[]>(user.photos || []);
      const [interests, setInterests] = useState<Record<string, number>>(user.interestRatings || {});
      const [newInterest, setNewInterest] = useState('');

      // Sync photos whenever authUser.photos is updated from outside (e.g. after avatar upload)
      useEffect(() => {
          setPhotos(user.photos || []);
      }, [user.photos?.join(',')]);

      const handleSave = () => {
          webAuthService.updateStoredUser({
              name: editName,
              profession: editProfession,
              bio: editBio,
              photos,
              avatar: photos.length > 0 ? photos[0] : user.avatar,
              interests: interests as Record<string, number>,
          });
          setAuthUser(webAuthService.getUser());
          setIsEditing(false);
      };

      const shufflePhotos = () => {
          setPhotos([...photos].sort(() => 0.5 - Math.random()));
      };

      const removePhoto = (index: number) => {
          setPhotos(photos.filter((_, i) => i !== index));
      };

      const addPhoto = () => {
          fileInputRef.current?.click();
      };

      const removeInterest = (key: string) => {
          const newInterests = { ...interests };
          delete newInterests[key];
          setInterests(newInterests);
      };

      const addInterest = () => {
          if(newInterest.trim()) {
              setInterests({ ...interests, [newInterest.trim()]: 5 });
              setNewInterest('');
          }
      };

      return (
          <div className="flex flex-col flex-1 h-full bg-gray-50 min-h-0">
              {/* Profile Banner */}
              <div className="relative">
                  <div className="h-32 bg-gradient-to-r from-blue-800 to-blue-600 rounded-b-3xl" />
                  <div className="absolute -bottom-12 left-1/2 -translate-x-1/2">
                      <div className="w-24 h-24 rounded-full border-4 border-white bg-gray-200 overflow-hidden shadow-lg">
                          {currentUser.avatar ? (
                              <img src={currentUser.avatar} className="w-full h-full object-cover" alt={currentUser.name} />
                          ) : (
                              <div className="w-full h-full bg-blue-500 flex items-center justify-center text-white text-3xl font-bold">{currentUser.name?.[0]}</div>
                          )}
                      </div>
                  </div>
              </div>

              <div className="flex-1 overflow-y-auto pt-16 px-5 pb-6">
                   {/* Name & Info */}
                   <div className="text-center mb-6">
                       {isEditing ? <input value={editName} onChange={e=>setEditName(e.target.value)} className="text-2xl font-bold text-gray-900 border-b border-blue-300 w-full mb-1 outline-none bg-transparent text-center"/> : <h2 className="text-2xl font-bold text-gray-900">{editName}{currentUser.age ? `, ${currentUser.age}` : ''}</h2>}
                       {isEditing ? <input value={editProfession} onChange={e=>setEditProfession(e.target.value)} className="text-gray-500 font-medium border-b border-blue-300 w-full outline-none bg-transparent text-center" placeholder="Add profession..."/> : (editProfession ? <p className="text-gray-500 font-medium mt-0.5">{editProfession}</p> : null)}
                       <div className="flex items-center justify-center mt-3 space-x-3">
                           <button onClick={() => setViewingConnectionsOf(currentUser)} className="text-sm font-bold text-blue-600 hover:underline">{realConnections.length} Connections</button>
                       </div>
                       <div className="flex items-center justify-center mt-2 space-x-2">
                           <span className="text-xs bg-blue-100 text-blue-700 px-3 py-1 rounded-full uppercase font-bold tracking-wider">{subscriptionTier} Plan</span>
                           {subscriptionTier === 'free' && <button onClick={() => setShowPremiumModal(true)} className="text-xs bg-gradient-to-r from-blue-700 to-blue-600 text-white px-4 py-1 rounded-full font-bold shadow-sm hover:shadow-md transition-shadow">Upgrade</button>}
                       </div>
                       <button onClick={() => isEditing ? handleSave() : setIsEditing(true)} className="mt-3 text-sm font-semibold text-blue-600 border border-blue-600 px-5 py-1.5 rounded-full hover:bg-blue-50 transition-colors">{isEditing ? 'Save' : 'Edit Profile'}</button>
                   </div>

                   {/* Photos Section */}
                   <div className="bg-white rounded-xl border border-gray-200 p-4 mb-4 shadow-sm">
                       <div className="flex justify-between items-center mb-3">
                            <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wider">Photos</h3>
                            {isEditing && (
                                <div className="space-x-2">
                                    <button onClick={shufflePhotos} className="text-xs text-blue-600 font-bold hover:underline">Shuffle</button>
                                    <button onClick={addPhoto} className="text-xs text-blue-600 font-bold hover:underline">+ Add</button>
                                </div>
                            )}
                       </div>
                       <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileChange} />
                       <div className="grid grid-cols-3 gap-2">
                           {photos.map((url, i) => (
                               <div key={i} className={`relative rounded-xl overflow-hidden bg-gray-100 ${i===0 ? 'col-span-2 row-span-2 aspect-[1]' : 'aspect-[1]'}`}>
                                   <img src={url} className="w-full h-full object-cover" alt="pic"/>
                                   {isEditing && (
                                       <button onClick={() => removePhoto(i)} className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold shadow-md">&times;</button>
                                   )}
                               </div>
                           ))}
                           {photos.length < 6 && isEditing && (
                                <div className="aspect-[1] bg-blue-50 rounded-xl flex items-center justify-center cursor-pointer text-blue-400 hover:bg-blue-100 transition-colors border-2 border-dashed border-blue-200" onClick={addPhoto}>
                                    <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v16m8-8H4" /></svg>
                                </div>
                           )}
                       </div>
                   </div>

                   {/* Interests Section */}
                   <div className="bg-white rounded-xl border border-gray-200 p-4 mb-4 shadow-sm">
                       <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wider mb-3">Interests</h3>
                       <div className="space-y-2">
                           {Object.entries(interests).map(([interest, rating]) => (
                               <div key={interest} className="flex items-center justify-between bg-blue-50/50 p-3 rounded-xl border border-blue-100/50">
                                   <span className="text-sm font-medium text-gray-800">{interest}</span>
                                   <div className="flex items-center space-x-2">
                                        <div className="flex text-yellow-400 text-sm">{'★'.repeat(rating as number)}{'☆'.repeat(5-(rating as number))}</div>
                                        {isEditing && <button onClick={() => removeInterest(interest)} className="text-gray-400 hover:text-red-500 text-xs ml-2">Remove</button>}
                                   </div>
                               </div>
                           ))}
                       </div>
                       {isEditing && (
                           <div className="mt-3 flex space-x-2">
                               <input value={newInterest} onChange={e=>setNewInterest(e.target.value)} className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm flex-1 outline-none text-gray-900 focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-all" placeholder="Add interest..." />
                               <button onClick={addInterest} className="bg-blue-600 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-blue-700 transition-colors">Add</button>
                           </div>
                       )}
                   </div>

                   {/* About Section */}
                   <div className="bg-white rounded-xl border border-gray-200 p-4 mb-4 shadow-sm">
                       <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wider mb-3">About</h3>
                       {isEditing ? <textarea value={editBio} onChange={e=>setEditBio(e.target.value)} className="w-full border border-gray-200 rounded-xl p-3 text-sm h-24 bg-gray-50 text-gray-900 focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-all resize-none"/> : <p className="text-gray-700 leading-relaxed text-sm">{editBio || 'No bio yet. Tap Edit to add one.'}</p>}
                   </div>

                   {/* Logout */}
                   <button
                     onClick={handleLogout}
                     className="w-full mt-2 mb-8 bg-white border border-gray-200 text-red-500 font-semibold py-3 rounded-xl hover:bg-red-50 hover:border-red-200 transition-all shadow-sm"
                   >
                     Sign Out
                   </button>
              </div>
          </div>
      )
  }

  // --- Auth Gate ──────────────────────────────────────────────────────────────
  if (!authUser) {
    return authScreen === 'login'
      ? <LoginScreen onLogin={handleLogin} onNavigateRegister={() => setAuthScreen('register')} />
      : <RegisterScreen onRegister={handleLogin} onNavigateLogin={() => setAuthScreen('login')} />;
  }

  // --- RENDERING LOGIC (Priority Ordered Stack) ---

  const layoutProps = {
    activeTab,
    onTabChange: handleTabChange,
    onSearch: handleSearch,
    searchResults,
    notificationCount,
    messageCount,
    onNotificationsClick: handleOpenNotifications,
    navbar: (
      <Navbar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onSearch={handleSearch}
        searchResults={searchResults}
        notificationCount={notificationCount}
        messageCount={messageCount}
        notificationsActive={showNotificationsPanel}
        onNotificationsClick={handleOpenNotifications}
        currentUser={currentUser}
        onViewProfile={() => handleTabChange('profile')}
        onOpenSettings={() => setShowSettings(true)}
        onOpenPremium={() => setShowPremiumModal(true)}
        onLogout={handleLogout}
      />
    ),
    leftSidebar: (
      <LeftSidebar
        currentUser={currentUser!}
        subscriptionTier={subscriptionTier}
        connectionsCount={realConnections.length}
        onViewProfile={() => handleTabChange('profile')}
        onViewConnections={() => setViewingConnectionsOf(currentUser!)}
        onOpenPremium={() => setShowPremiumModal(true)}
        onTabChange={handleTabChange}
      />
    ),
    rightSidebar: <RightSidebarAgent onExpand={() => handleTabChange('agent')} />,
  };

  // 1. Premium Modal (Highest)
  if (showPremiumModal) {
      return (
        <React.Fragment>
            <Layout activeTab={activeTab} onTabChange={handleTabChange} onSearch={handleSearch} searchResults={searchResults}>{/* Background */}</Layout>
            <PremiumModal currentTier={subscriptionTier} onClose={() => setShowPremiumModal(false)} onUpgrade={(tier) => { setSubscriptionTier(tier); setShowPremiumModal(false); }}/>
        </React.Fragment>
      );
  }
  // 2. New Chat / Community Overlays
  if (showNewChatOverlay || showNewCommunityOverlay) {
      // Load real users when overlay opens
      if ((showNewChatOverlay || showNewCommunityOverlay) && newChatUsers.length === 0) {
          chatService.searchUsers('').then(users => {
              setNewChatUsers(users.filter(u => u.id !== authUser?.id));
          }).catch(() => {});
      }

      const filteredNewChatUsers = newChatSearch.trim()
          ? newChatUsers.filter(u => u.name.toLowerCase().includes(newChatSearch.toLowerCase()))
          : newChatUsers;

      return (
          <Layout {...layoutProps}>
              <div className="flex justify-center flex-1 min-h-0">
                  <div className="w-full max-w-4xl h-full bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden flex flex-col min-h-0">
                      <div className="px-4 py-4 bg-white border-b sticky top-0 z-10 shadow-sm flex items-center">
                          <button onClick={() => { setShowNewChatOverlay(false); setShowNewCommunityOverlay(false); setNewChatSearch(''); }} className="text-gray-500 mr-3"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button>
                          <h1 className="text-xl font-bold">{showNewChatOverlay ? 'New Chat' : 'New Community'}</h1>
                      </div>
                      <div className="flex-1 overflow-y-auto p-4">
                          {showNewCommunityOverlay && (
                              <div className="mb-6 space-y-4">
                                  <input 
                                    value={newCommunityName}
                                    onChange={(e) => setNewCommunityName(e.target.value)}
                                    className="w-full border p-3 rounded-lg outline-none bg-white text-gray-900" 
                                    placeholder="Community Name"
                                  />
                                  <textarea 
                                    value={newCommunityDesc}
                                    onChange={(e) => setNewCommunityDesc(e.target.value)}
                                    className="w-full border p-3 rounded-lg outline-none bg-white text-gray-900 h-24" 
                                    placeholder="Description..."
                                  />
                                  <button onClick={handleCreateCommunity} className="w-full bg-blue-600 text-white font-bold py-3 rounded-xl">Create Community</button>
                              </div>
                          )}

                          <h3 className="font-bold text-gray-500 text-sm mb-2 uppercase">{showNewCommunityOverlay ? 'Add Members' : 'Find People'}</h3>
                          {/* Search bar for users */}
                          <input
                              value={newChatSearch}
                              onChange={e => setNewChatSearch(e.target.value)}
                              placeholder="Search by name..."
                              className="w-full bg-gray-100 rounded-full px-4 py-2 text-sm outline-none mb-3"
                          />
                          {filteredNewChatUsers.length === 0 && (
                              <p className="text-center text-sm text-gray-400 py-4">No users found. Try searching by name.</p>
                          )}
                          {filteredNewChatUsers.map(p => (
                              <div key={p.id} onClick={() => !showNewCommunityOverlay && handleStartChat(p)} className="flex items-center p-3 border-b border-gray-50 cursor-pointer hover:bg-gray-50">
                                  <img src={p.avatar} className="w-10 h-10 rounded-full bg-gray-200 mr-3"/>
                                  <div className="flex-1">
                                      <h4 className="font-bold text-gray-900">{p.name}</h4>
                                      <p className="text-xs text-gray-500">{p.profession ?? p.bio?.substring(0,40)}</p>
                                  </div>
                                  {showNewCommunityOverlay ? (
                                      <button className="text-blue-600 text-sm font-bold">+ Add</button>
                                  ) : (
                                      <button className="bg-gray-100 text-gray-600 text-xs px-3 py-1 rounded-full font-bold">Chat</button>
                                  )}
                              </div>
                          ))}
                      </div>
                  </div>
              </div>
          </Layout>
      )
  }

  // 3. Child Profile (Deepest Level) - Viewing a profile FROM Connections list
  if (viewingChildProfile) {
      // Re-use logic for profile view
      const handleRateInterest = (interest: string) => {
          alert(`You rated ${viewingChildProfile.name} on ${interest}!`);       
      };

      return (
          <Layout {...layoutProps}>
              <div className="flex justify-center flex-1 min-h-0">
                  <div className="w-full max-w-4xl h-full bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden flex flex-col min-h-0">
                      <div className="px-4 py-4 bg-white border-b sticky top-0 z-10 shadow-sm flex items-center">
                          <button onClick={() => setViewingChildProfile(null)} className="text-gray-500 mr-3"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button>
                          <h1 className="text-xl font-bold">Profile</h1>
                      </div>
                      <div className="flex-1 overflow-y-auto p-4">
                         <div className="flex flex-col items-center mb-6">
                             <img src={viewingChildProfile.avatar} className="w-24 h-24 rounded-full bg-gray-200 mb-4 object-cover"/>
                             <h2 className="text-2xl font-bold text-gray-900">{viewingChildProfile.name}, {viewingChildProfile.age}</h2>
                             <p className="text-gray-500 font-medium">{viewingChildProfile.profession || 'Member'}</p>
                             {viewingChildProfile.distance && (
                                 <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded mt-1">📍 {viewingChildProfile.distance} miles away</span>
                             )}
                             <p className="text-sm text-gray-500 font-medium mt-1">{viewingChildProfile.connectionsCount || 0} Connections</p>
                         </div>
                         <div className="flex justify-center space-x-3 mb-8">   
                             <button onClick={() => handleStartChat(viewingChildProfile)} className="bg-blue-600 text-white px-6 py-2 rounded-full font-bold shadow-md active:scale-95 transition-transform">Chat</button>
                             {(() => {
                                 const status = connectStatus[viewingChildProfile.id];
                                 const meta = connectMeta[viewingChildProfile.id];
                                 const isPendingReceived = status === 'pending' && meta && !meta.isRequester && meta.connectionId;
                                 if (isPendingReceived) {
                                     return (
                                         <>
                                             <button onClick={() => handleAcceptConnection(viewingChildProfile.id, meta.connectionId!)} className="px-5 py-2 rounded-full font-bold bg-green-600 text-white active:scale-95 transition-transform">Accept</button>
                                             <button onClick={() => handleDeclineConnection(viewingChildProfile.id, meta.connectionId!)} className="px-5 py-2 rounded-full font-bold bg-gray-100 text-gray-700 border border-gray-200 active:scale-95 transition-transform">Decline</button>
                                         </>
                                     );
                                 }
                                 return (
                                     <button
                                         onClick={() => handleConnect(viewingChildProfile)}
                                         className={`px-6 py-2 rounded-full font-bold border active:scale-95 transition-transform ${
                                             status === 'accepted' ? 'bg-green-100 text-green-700 border-green-200' :
                                             status === 'pending' ? 'bg-yellow-100 text-yellow-700 border-yellow-200' :
                                             'bg-gray-100 text-gray-900 border-gray-200'
                                         }`}
                                         onMouseEnter={() => loadConnectionStatus(viewingChildProfile.id)}
                                     >
                                         {status === 'accepted' ? '✔ Connected' :
                                          status === 'pending' ? 'Pending...' : 'Connect'}
                                     </button>
                                 );
                             })()}
                         </div>
                          <div className="grid grid-cols-3 gap-2 mb-6">
                               {[0,1,2,3,4,5].map(i => (
                                   <div key={i} className={`relative rounded-xl overflow-hidden bg-gray-100 aspect-[1]`}>
                                       <img src={`https://picsum.photos/seed/${viewingChildProfile.id}${i}/200`} className="w-full h-full object-cover" alt="pic"/>
                                   </div>
                               ))}
                           </div>
                         <div className="mb-6 bg-gray-50 p-4 rounded-xl">       
                             <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-3">Interests</h3>
                             <div className="space-y-3">
                                 {Object.entries(viewingChildProfile.interestRatings || {}).map(([interest, rating]) => (
                                     <div key={interest} className="flex justify-between items-center">
                                         <div><span className="font-medium text-gray-900">{interest}</span></div>
                                         <div className="flex items-center space-x-2">
                                             <div className="flex text-yellow-400 text-xs">{'★'.repeat(rating as number)}{'☆'.repeat(5-(rating as number))}</div>
                                             <button onClick={() => handleRateInterest(interest)} className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-sm font-bold active:bg-blue-200">+</button>   
                                         </div>
                                     </div>
                                 ))}
                             </div>
                         </div>
                         <div className="mb-6"><h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-2">About</h3><p className="text-gray-800 leading-relaxed text-sm">{viewingChildProfile.bio || 'No bio available.'}</p></div>
                      </div>
                  </div>
              </div>
          </Layout>
      )
  }

  // 4. Visit Details (Community of people sorted by distance)
  if (viewingVisitDetails) {
      // Sort attendees by distance
            const sortedAttendees = [...viewingVisitDetails.attendees].sort((a, b) =>
                (a.distanceMeters ?? 999999) - (b.distanceMeters ?? 999999)
            );

      return (
          <Layout {...layoutProps}>
              <div className="flex justify-center flex-1 min-h-0">
                  <div className="w-full max-w-4xl h-full bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden flex flex-col min-h-0">
                      <div className="px-4 py-4 bg-white border-b sticky top-0 z-10 shadow-sm flex items-center">
                          <button onClick={() => setViewingVisitDetails(null)} className="text-gray-500 mr-3"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button>
                          <div className="flex-1">
                              <h1 className="text-xl font-bold leading-none">{viewingVisitDetails.placeName}</h1>
                              <p className="text-xs text-gray-500 mt-1">Community • {sortedAttendees.length} People</p>
                          </div>
                      </div>
                      <div className="flex-1 overflow-y-auto p-4 space-y-3">
                          {sortedAttendees.map(p => (
                              <div key={p.id} onClick={() => handleViewProfile(p)} className="flex items-center p-3 bg-gray-50 rounded-xl cursor-pointer">
                                  <img src={p.avatar} className="w-12 h-12 rounded-full bg-gray-200 mr-3 object-cover"/>
                                  <div className="flex-1">
                                      <h4 className="font-bold text-gray-900">{p.name}</h4>
                                      <p className="text-xs text-gray-500">{p.profession}</p>
                                  </div>
                                  <div className="text-right">
                                       <span className="block text-blue-600 font-bold text-sm">{Math.round(p.distanceMeters ?? 0)} m</span>
                                       <span className="text-[10px] text-gray-400">away</span>
                                  </div>
                              </div>
                          ))}
                      </div>
                      <div className="p-4 border-t bg-white safe-pb">
                           <button
                               onClick={async () => {
                                   try {
                                       // Always ensure the location group exists, then open it.
                                       const group = await apiClient.post<any>(`/visits/${viewingVisitDetails.id}/group`);
                                       const chatId = group?.chat?.id;
                                       if (!chatId) throw new Error('Group not available');
                                       // Ensure chat info is present before mounting the discussion UI.
                                       if (!chatService.getChat(chatId)) {
                                            await chatService.refreshChats(true);
                                        }
                                        openVisitDiscussion(chatId, group?.chat?.name ?? viewingVisitDetails.placeName ?? 'Discussion', group?.members ?? []);
                                        setViewingVisitDetails(null); // Clear overlay so the Feed can show.
                                   } catch (e) {
                                       console.warn('Failed to join discussion:', e);
                                       alert('Could not open discussion. Please try again.');
                                   }
                               }}
                               className="w-full bg-black text-white font-bold py-3 rounded-xl"
                           >
                               Join Discussion
                           </button>
                      </div>
                  </div>
              </div>
          </Layout>
      );
  }

  // 5. Connections List
  if (viewingConnectionsOf) {
      return (
          <Layout {...layoutProps}>
              <div className="flex justify-center flex-1 min-h-0">
                  <div className="w-full max-w-4xl h-full bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden flex flex-col min-h-0">
                      <div className="px-4 py-4 bg-white border-b sticky top-0 z-10 shadow-sm flex items-center">
                          <button onClick={() => setViewingConnectionsOf(null)} className="text-gray-500 mr-3"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button>
                          <h1 className="text-xl font-bold">Connections ({realConnections.length})</h1>
                      </div>
                      <div className="flex-1 overflow-y-auto p-4 space-y-3">
                          {realConnections.length === 0 && (
                              <div className="text-center text-gray-400 mt-10">
                                  <p className="text-4xl mb-3">👥</p>
                                  <p className="font-medium">No connections yet</p>
                                  <p className="text-sm mt-1">Search for people and send connection requests!</p>
                              </div>
                          )}
                          {realConnections.map(p => (
                              <div key={p.id} onClick={() => handleViewProfile(p)} className="flex items-center cursor-pointer border-b border-gray-50 pb-2">
                                  <img src={p.avatar} className="w-12 h-12 rounded-full bg-gray-200 mr-3"/>
                                  <div>
                                      <p className="font-bold text-gray-900">{p.name}</p>
                                      <p className="text-xs text-gray-500">{p.profession ?? p.bio?.substring(0, 40)}</p>
                                  </div>
                              </div>
                          ))}
                      </div>
                  </div>
              </div>
          </Layout>
      )
  }

  // 6. Profile (Drill down leaf) - Standard view
  if (viewingProfile) {
      const handleRateInterest = (interest: string) => {
          alert(`You rated ${viewingProfile.name} on ${interest}!`);
      };

      return (
          <Layout {...layoutProps}>
              <div className="flex justify-center flex-1 min-h-0">
                  <div className="w-full max-w-4xl h-full bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden flex flex-col min-h-0">
                      <div className="px-4 py-4 bg-white border-b sticky top-0 z-10 shadow-sm flex items-center">
                          <button onClick={() => setViewingProfile(null)} className="text-gray-500 mr-3"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button>
                          <h1 className="text-xl font-bold">Profile</h1>
                      </div>
                      <div className="flex-1 overflow-y-auto p-4">
                         <div className="flex flex-col items-center mb-6">
                             <img src={viewingProfile.avatar} className="w-24 h-24 rounded-full bg-gray-200 mb-4 object-cover"/>
                             <h2 className="text-2xl font-bold text-gray-900">{viewingProfile.name}, {viewingProfile.age}</h2>
                             <p className="text-gray-500 font-medium">{viewingProfile.profession || 'Member'}</p>
                             {/* Show distance for others */}
                             {viewingProfile.id !== 'me' && viewingProfile.distance && (
                                 <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded mt-1">📍 {viewingProfile.distance} miles away</span>
                             )}
                             <button onClick={() => setViewingConnectionsOf(viewingProfile)} className="text-sm text-blue-600 font-bold mt-1 hover:underline">{viewingProfile.connectionsCount || 0} Connections</button>
                         </div>
                         <div className="flex justify-center space-x-3 mb-8">
                             <button onClick={() => handleStartChat(viewingProfile)} className="bg-blue-600 text-white px-6 py-2 rounded-full font-bold shadow-md active:scale-95 transition-transform">Chat</button>
                             {(() => {
                                 const status = connectStatus[viewingProfile.id];
                                 const meta = connectMeta[viewingProfile.id];
                                 const isPendingReceived = status === 'pending' && meta && !meta.isRequester && meta.connectionId;
                                 if (isPendingReceived) {
                                     return (
                                         <>
                                             <button onClick={() => handleAcceptConnection(viewingProfile.id, meta.connectionId!)} className="px-5 py-2 rounded-full font-bold bg-green-600 text-white active:scale-95 transition-transform">Accept</button>
                                             <button onClick={() => handleDeclineConnection(viewingProfile.id, meta.connectionId!)} className="px-5 py-2 rounded-full font-bold bg-gray-100 text-gray-700 border border-gray-200 active:scale-95 transition-transform">Decline</button>
                                         </>
                                     );
                                 }
                                 return (
                                     <button
                                         onClick={() => handleConnect(viewingProfile)}
                                         className={`px-6 py-2 rounded-full font-bold border active:scale-95 transition-transform ${
                                             status === 'accepted' ? 'bg-green-100 text-green-700 border-green-200' :
                                             status === 'pending' ? 'bg-yellow-100 text-yellow-700 border-yellow-200' :
                                             'bg-gray-100 text-gray-900 border-gray-200'
                                         }`}
                                         onMouseEnter={() => loadConnectionStatus(viewingProfile.id)}
                                     >
                                         {status === 'accepted' ? '✔ Connected' :
                                          status === 'pending' ? 'Pending...' : 'Connect'}
                                     </button>
                                 );
                             })()}
                         </div>
                          <div className="grid grid-cols-3 gap-2 mb-6">
                               {[0,1,2,3,4,5].map(i => (
                                   <div key={i} className={`relative rounded-xl overflow-hidden bg-gray-100 aspect-[1]`}>
                                       {/* Simulated Photos for other users */}
                                       <img src={`https://picsum.photos/seed/${viewingProfile.id}${i}/200`} className="w-full h-full object-cover" alt="pic"/>
                                   </div>
                               ))}
                           </div>
                         <div className="mb-6 bg-gray-50 p-4 rounded-xl">
                             <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-3">Interests</h3>
                             <div className="space-y-3">
                                 {Object.entries(viewingProfile.interestRatings || {}).map(([interest, rating]) => (
                                     <div key={interest} className="flex justify-between items-center">
                                         <div><span className="font-medium text-gray-900">{interest}</span></div>
                                         <div className="flex items-center space-x-2">
                                             <div className="flex text-yellow-400 text-xs">{'★'.repeat(rating as number)}{'☆'.repeat(5-(rating as number))}</div>
                                             <button onClick={() => handleRateInterest(interest)} className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-sm font-bold active:bg-blue-200">+</button>
                                         </div>
                                     </div>
                                 ))}
                             </div>
                         </div>
                         <div className="mb-6"><h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-2">About</h3><p className="text-gray-800 leading-relaxed text-sm">{viewingProfile.bio || 'No bio available.'}</p></div>
                      </div>
                  </div>
              </div>
          </Layout>
      )
  }

  // 7. Create Event Overlay
  if (isCreatingEvent) {
      return (
          <Layout {...layoutProps}>
              <div className="flex justify-center flex-1 min-h-0">
                  <div className="w-full max-w-4xl h-full bg-gray-50 rounded-xl border border-gray-200 shadow-lg overflow-hidden flex flex-col min-h-0">
                      <div className="px-6 py-4 bg-white border-b border-gray-200 sticky top-0 z-10 flex items-center">
                          <button onClick={() => setIsCreatingEvent(false)} className="text-gray-500 hover:text-gray-700 mr-3 transition-colors">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                          </button>
                          <h1 className="text-xl font-bold text-gray-900 tracking-tight">Create Event</h1>
                      </div>
                      <div className="flex-1 overflow-y-auto p-6 space-y-6">
                          <div>
                            <label className="block text-sm font-semibold text-gray-800 mb-1.5">Event Topic</label>
                            <input value={createTopic} onChange={e=>setCreateTopic(e.target.value)} type="text" className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm outline-none bg-white text-gray-900 focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-all" placeholder="e.g. Sunday Brunch" />
                          </div>
                          <div>
                              <label className="block text-sm font-semibold text-gray-800 mb-1.5">Cover Photo</label>
                              <input type="file" ref={createEventImageRef} className="hidden" accept="image/*" onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (!f) return;
                                  setCreateEventImageFile(f);
                                  setCreateEventImagePreview(URL.createObjectURL(f));
                              }} />
                              <div
                                  onClick={() => createEventImageRef.current?.click()}
                                  className="w-full h-36 border-2 border-dashed border-blue-300 rounded-xl overflow-hidden flex flex-col items-center justify-center text-blue-400 text-sm bg-blue-50/50 cursor-pointer hover:bg-blue-50 hover:border-blue-400 transition-all relative gap-2"
                              >
                                  {createEventImagePreview
                                      ? <img src={createEventImagePreview} className="w-full h-full object-cover" alt="preview" />
                                      : <>
                                          <svg className="w-8 h-8 text-blue-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                          <span>Click to upload cover photo</span>
                                        </>
                                  }
                              </div>
                              {createEventImagePreview && (
                                  <button onClick={() => { setCreateEventImageFile(null); setCreateEventImagePreview(null); }} className="mt-1.5 text-xs text-red-500 hover:text-red-700 font-medium">Remove photo</button>
                              )}
                          </div>
                          <div>
                            <label className="block text-sm font-semibold text-gray-800 mb-1.5">Description</label>
                            <textarea value={createDesc} onChange={e=>setCreateDesc(e.target.value)} className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm outline-none h-28 bg-white text-gray-900 focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-all resize-none" placeholder="What's the plan?" />
                          </div>
                          <div className="grid grid-cols-2 gap-4">
                              <div>
                                <label className="block text-sm font-semibold text-gray-800 mb-1.5">Date</label>
                                <input value={createDate} onChange={e=>setCreateDate(e.target.value)} type="date" className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm bg-white text-gray-900 focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-all" />
                              </div>
                              <div>
                                <label className="block text-sm font-semibold text-gray-800 mb-1.5">Time</label>
                                <input value={createTime} onChange={e=>setCreateTime(e.target.value)} type="time" className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm bg-white text-gray-900 focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-all" />
                              </div>
                          </div>
                          <div>
                            <label className="block text-sm font-semibold text-gray-800 mb-1.5">Duration</label>
                            <input value={createDuration} onChange={e=>setCreateDuration(e.target.value)} type="text" className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm bg-white text-gray-900 focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-all" placeholder="e.g. 2 hours" />
                          </div>
                          <div>
                            <label className="block text-sm font-semibold text-gray-800 mb-1.5">Location</label>
                            <div onClick={() => setShowLocPicker(true)} className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm flex justify-between items-center cursor-pointer bg-white hover:border-blue-400 transition-all">
                              <span className={createLocation ? 'text-gray-900' : 'text-gray-400'}>{createLocation || 'Select on Map'}</span>
                              <svg className="w-5 h-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                            </div>
                          </div>
                          
                          {/* Premium Reputation Cutoff */}
                          <div className={`p-4 rounded-xl border ${subscriptionTier === 'free' ? 'bg-gray-100 border-gray-200' : 'bg-blue-50 border-blue-200'}`}>
                              <div className="flex justify-between items-center mb-2">
                                  <label className="block text-sm font-bold text-gray-700">Minimum Reputation (Rating)</label>
                                  {subscriptionTier === 'free' && <span className="text-[10px] bg-gray-200 text-gray-500 px-2 py-1 rounded">PREMIUM</span>}
                              </div>
                              <input 
                                type="range" min="0" max="5" step="1" 
                                value={createMinRating} 
                                onChange={(e) => setCreateMinRating(parseInt(e.target.value))}
                                disabled={subscriptionTier === 'free'}
                                className="w-full accent-blue-600 bg-white"
                              />
                              <div className="text-center text-sm font-medium mt-1">{createMinRating > 0 ? `${createMinRating} stars & up` : 'Open to everyone'}</div>
                              {subscriptionTier === 'free' && <button onClick={() => setShowPremiumModal(true)} className="text-blue-600 text-xs mt-2 underline w-full text-center">Upgrade to use this filter</button>}
                          </div>

                           <div><label className="block text-sm font-medium text-gray-700 mb-1">Invite People</label><button onClick={() => setInvitePickerOpen(true)} className="w-full py-2 bg-gray-100 rounded-lg text-blue-600 text-sm font-medium border border-dashed border-gray-300 flex items-center justify-center">{createInvitees.length > 0 ? `${createInvitees.length} people selected` : '+ Select People'}</button></div>
                      </div>
                      <div className="px-6 py-4 border-t border-gray-200 bg-white safe-pb">
                        <button
                          disabled={isPublishingEvent}
                          onClick={async () => {
                            if (!createTopic.trim() || !createDate || !createTime) {
                              alert('Please fill in Event Topic, Date, and Time');
                              return;
                            }
                            setIsPublishingEvent(true);
                            try {
                              const created: any = await apiClient.post('/events', {
                                title: createTopic,
                                description: createDesc,
                                startTime: `${createDate}T${createTime}:00`,
                                locationName: createLocation || 'TBD',
                                category: 'General',
                                minRating: createMinRating,
                                durationMinutes: createDuration ? parseInt(createDuration) || undefined : undefined,
                              });
                              if (createEventImageFile && created?.id) {
                                const imgForm = new FormData();
                                imgForm.append('image', createEventImageFile);
                                await apiClient.upload(`/events/${created.id}/image`, imgForm);
                              }
                              await fetchEvents();
                              setIsCreatingEvent(false);
                              setCreateTopic(''); setCreateDesc(''); setCreateDate('');
                              setCreateTime(''); setCreateDuration(''); setCreateLocation('');
                              setCreateEventImageFile(null); setCreateEventImagePreview(null);
                              alert('Event created successfully!');
                            } catch (err: any) {
                              alert(err.message || 'Failed to create event');
                            } finally {
                              setIsPublishingEvent(false);
                            }
                          }}
                          className={`w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-2xl shadow-sm hover:shadow-md transition-all text-sm ${isPublishingEvent ? 'opacity-50 cursor-not-allowed' : ''}`}
                        >
                          {isPublishingEvent ? 'Publishing…' : 'Publish Event'}
                        </button>
                      </div>
                      {showLocPicker && (
                          <div className="absolute inset-0 z-50 bg-gray-100 flex flex-col">
                              <div className="bg-white p-4 border-b flex items-center"><button onClick={() => setShowLocPicker(false)} className="text-gray-500 mr-3"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button><h3 className="font-bold">Pick Location</h3></div>
                              <div className="flex-1 relative bg-blue-100 flex items-center justify-center">
                                  <div className="text-center"><div className="text-4xl">🗺️</div><p className="text-gray-500 font-medium">Map View</p></div>
                                  <button onClick={() => { setCreateLocation('123 Main St, San Francisco'); setShowLocPicker(false); }} className="absolute bottom-10 bg-black text-white px-6 py-2 rounded-full font-bold shadow-lg">Select this location</button>
                              </div>
                          </div>
                      )}
                      {invitePickerOpen && (
                          <div className="absolute inset-0 z-50 bg-white flex flex-col">
                              <div className="bg-white p-4 border-b flex items-center">
                                  <button onClick={() => setInvitePickerOpen(false)} className="text-gray-500 mr-3"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button>
                                  <h3 className="font-bold">Invite People</h3>
                              </div>
                              <div className="flex-1 overflow-y-auto p-4">
                                  {MOCK_PARTICIPANTS.map(p => {
                                      const isSelected = createInvitees.includes(p.id);
                                      return (
                                          <div key={p.id} onClick={() => {
                                              if (isSelected) setCreateInvitees(prev => prev.filter(id => id !== p.id));
                                              else setCreateInvitees(prev => [...prev, p.id]);
                                          }} className="flex items-center justify-between py-3 border-b border-gray-50 cursor-pointer">
                                              <div className="flex items-center">
                                                  <img src={p.avatar} className="w-10 h-10 rounded-full bg-gray-200 mr-3" alt={p.name}/>
                                                  <span className="font-medium text-gray-900">{p.name}</span>
                                              </div>
                                              <div className={`w-6 h-6 rounded-full border flex items-center justify-center ${isSelected ? 'bg-blue-600 border-blue-600' : 'border-gray-300'}`}>
                                                  {isSelected && <span className="text-white text-xs">✓</span>}
                                              </div>
                                          </div>
                                      );
                                  })}
                              </div>
                              <div className="p-4 border-t bg-white safe-pb">
                                  <button onClick={() => setInvitePickerOpen(false)} className="w-full bg-black text-white font-bold py-3 rounded-xl">Done ({createInvitees.length})</button>
                              </div>
                          </div>
                      )}
                  </div>
              </div>
          </Layout>
      )
  }

  // 8. Event Details (Drill down leaf)
  if (viewingEvent) {
      const visibleAttendees = MOCK_PARTICIPANTS.slice(0, getVisibleAttendeesCount());
      const hiddenCount = Math.max(0, MOCK_PARTICIPANTS.length - getVisibleAttendeesCount());
      return (
          <Layout {...layoutProps}>
              <div className="flex justify-center flex-1 min-h-0">
                  <div className="w-full max-w-4xl h-full bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden flex flex-col min-h-0">
                      <div className="px-4 py-4 bg-white border-b sticky top-0 z-10 shadow-sm flex items-center"><button onClick={() => setViewingEvent(null)} className="text-gray-500 mr-3"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button><h1 className="text-xl font-bold">Event Details</h1></div>
                      <div className="flex-1 overflow-y-auto p-4">
                          <div className="h-56 w-full rounded-2xl mb-4 overflow-hidden relative"><img src={viewingEvent.image || 'https://picsum.photos/800/400'} className="w-full h-full object-cover" alt="cover"/></div>
                          <h2 className="text-2xl font-bold text-gray-900">{viewingEvent.title}</h2>
                          <div className="mt-4 space-y-2 text-gray-600 text-sm">
                              <div className="flex items-center"><span className="w-6 text-center mr-2">📍</span><span className="font-medium mr-2">{viewingEvent.location}</span><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(viewingEvent.location)}`} target="_blank" rel="noreferrer" className="text-blue-600 underline text-xs">Open in Maps</a></div>
                              <div className="flex items-center"><span className="w-6 text-center mr-2">🕒</span><span className="font-medium">{new Date(viewingEvent.time).toLocaleString()} {viewingEvent.duration && `(${viewingEvent.duration})`}</span></div>
                          </div>
                          <p className="mt-4 text-gray-800 leading-relaxed border-t pt-4">{viewingEvent.description}</p>
                          <div className="mt-6"><h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-2">Attendees</h3>
                              <div className="space-y-3">{visibleAttendees.map(p => (<div key={p.id} onClick={() => handleViewProfile(p)} className="flex items-center cursor-pointer"><img src={p.avatar} className="w-10 h-10 rounded-full bg-gray-200 mr-3"/><span className="font-medium text-gray-900">{p.name}</span></div>))}
                                 {hiddenCount > 0 && (<button onClick={() => setShowPremiumModal(true)} className="w-full py-3 bg-gray-100 text-gray-600 rounded-xl font-medium text-sm">+ {hiddenCount} more (Upgrade to view)</button>)}
                              </div>
                          </div>
                      </div>
                       <div className="p-4 border-t bg-white safe-pb"><button className="w-full bg-gradient-to-r from-blue-700 to-blue-600 hover:from-blue-800 hover:to-blue-700 text-white font-bold py-3 rounded-xl shadow-md transition-all">Join Event</button></div>
                  </div>
              </div>
          </Layout>
      );
  }

  // 9. Community Info
  if (viewingGroupDetails) {
     const visibleParticipants = MOCK_PARTICIPANTS.slice(0, getVisibleAttendeesCount());
     const hiddenCount = Math.max(0, MOCK_PARTICIPANTS.length - getVisibleAttendeesCount());
      return (
          <div className="absolute inset-0 z-[60] bg-white flex flex-col h-full">
               <div className="px-4 py-4 bg-white border-b sticky top-0 z-10 shadow-sm flex items-center"><button onClick={() => setViewingGroupDetails(null)} className="text-gray-500 mr-3"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button><h1 className="text-xl font-bold">Community Info</h1></div>
              <div className="flex-1 overflow-y-auto p-4">
                 <div className="flex flex-col items-center mb-6"><img src={viewingGroupDetails.avatar} className="w-24 h-24 rounded-full bg-gray-200 mb-4 object-cover"/><h2 className="text-2xl font-bold text-gray-900">{viewingGroupDetails.name}</h2><p className="text-gray-500 font-medium mt-1 text-center">{viewingGroupDetails.description}</p></div>
                 <div className="flex justify-center mb-8"><button onClick={handleCreateEventFromGroup} className="bg-blue-600 text-white px-6 py-2 rounded-full font-bold shadow-md active:scale-95 transition-transform flex items-center hover:bg-blue-700"><svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg> Create Event</button></div>
                 <div className="mb-6"><h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-2">Members</h3><div className="space-y-3">{visibleParticipants.map(p => (<div key={p.id} onClick={() => handleViewProfile(p)} className="flex items-center cursor-pointer"><img src={p.avatar} className="w-10 h-10 rounded-full bg-gray-200 mr-3"/><div className="flex-1 border-b border-gray-50 py-2"><span className="font-medium text-gray-900">{p.name}</span></div></div>))}
                         {hiddenCount > 0 && (<button onClick={() => setShowPremiumModal(true)} className="w-full py-3 bg-gray-100 text-gray-600 rounded-xl font-medium text-sm">+ {hiddenCount} more (Upgrade to view)</button>)}</div>
                 </div>
              </div>
          </div>
      )
  }

  // 10. Visit Discussion (InterestGroupsPanel UI)
  if (false && viewingVisitDiscussionChatId) {
    const tier: 'free' | 'premium' =
      subscriptionTier === 'pro' || subscriptionTier === 'basic' ? 'premium' : 'free';

    return (
      <div className="absolute inset-0 z-40 bg-white h-full">
        <VisitDiscussionPanel
          chatId={viewingVisitDiscussionChatId}
          name={viewingVisitDiscussionName}
          emoji="📍"
          tier={tier}
          onBack={() => setViewingVisitDiscussionChatId(null)}
        />
      </div>
    );
  }

  // 10. Group Chat (use VisitDiscussionPanel UI)
  if (false && viewingGroupFeedId) {
      const tier: 'free' | 'premium' =
          subscriptionTier === 'pro' || subscriptionTier === 'basic' ? 'premium' : 'free';

      const chat = chatService.getChat(viewingGroupFeedId!);

      return (
        <div className="absolute inset-0 z-40 bg-white h-full">
            <VisitDiscussionPanel
                chatId={viewingGroupFeedId!}
                name={chat?.name ?? 'Discussion'}
                emoji="📍"
                tier={tier}
                onBack={() => setViewingGroupFeedId(null)}
            />
        </div>
      );
  }

  // 11. Chat Screen
  if (false && viewingChatId) {
      return (
        <div className="absolute inset-0 z-40 bg-white h-full">
            <ChatScreen 
                chatId={viewingChatId!}
                onBack={() => setViewingChatId(null)} 
                onHeaderClick={handleOpenChatProfile}
            />
        </div>
      );
  }

  return (
    <Layout {...layoutProps}>
      {viewingVisitDiscussionChatId ? (
        <VisitDiscussionPanel
          chatId={viewingVisitDiscussionChatId}
          name={viewingVisitDiscussionName}
          members={viewingVisitDiscussionMembers}
          onMemberClick={(member) => {
            const memberId = member?.id || member?._id || member?.userId || member?.user?.id;
            if (!memberId) return;
            const memberName = member?.name || member?.user?.name || 'Unknown member';
            const memberAvatar =
              member?.avatar ||
              member?.profileImage ||
              member?.photoUrl ||
              member?.imageUrl ||
              member?.user?.avatar ||
              member?.user?.profileImage ||
              member?.user?.photoUrl ||
              'https://picsum.photos/200';
            handleViewProfile({
              id: memberId,
              name: memberName,
              avatar: memberAvatar,
              bio: member.bio ?? '',
              interests: member.interests ?? [],
              profession: member.profession ?? undefined,
              age: member.age ?? undefined,
              interestRatings: {},
              distanceMeters: member.distanceMeters ?? undefined,
            });
          }}
          tier={subscriptionTier === 'pro' || subscriptionTier === 'basic' ? 'premium' : 'free'}
          onBack={() => {
            setViewingVisitDiscussionChatId(null);
            setViewingVisitDiscussionMembers([]);
          }}
        />
      ) : viewingGroupFeedId ? (
        <VisitDiscussionPanel
          chatId={viewingGroupFeedId}
          name={chatService.getChat(viewingGroupFeedId)?.name ?? 'Discussion'}
          members={[]}
          tier={subscriptionTier === 'pro' || subscriptionTier === 'basic' ? 'premium' : 'free'}
          onBack={() => setViewingGroupFeedId(null)}
        />
      ) : viewingChatId ? (
        <ChatScreen
          chatId={viewingChatId}
          onBack={() => setViewingChatId(null)}
          onHeaderClick={handleOpenChatProfile}
        />
      ) : activeTab === 'agent' ? (
        <AIAgentTab />
      ) : activeTab === 'visits' ? (
        <VisitsTab />
      ) : activeTab === 'chat' ? (
        <ChatTab
          currentUser={{
            ...currentUser,
            subscriptionTier:
              subscriptionTier === 'pro' || subscriptionTier === 'basic'
                ? 'premium'
                : 'free',
          }}
          onOpenChat={(id) => {
            setViewingGroupFeedId(null);
            setViewingVisitDiscussionChatId(null);
            setViewingChatId(id);
          }}
          onOpenGroup={(id) => {
            setViewingChatId(null);
            setViewingVisitDiscussionChatId(null);
            setViewingGroupFeedId(id);
          }}
          onNewChat={() => setShowNewChatOverlay(true)}
          onNewCommunity={() => setShowNewCommunityOverlay(true)}
        />
      ) : activeTab === 'events' ? (
        <EventsTab />
      ) : (
        <ProfileTab />
      )}
      {/* Notifications Panel overlay */}
      {showNotificationsPanel && (
        <NotificationsPanel
          onClose={handleCloseNotifications}
          onCountChange={setNotificationCount}
        />
      )}
      {/* Settings Page overlay */}
      {showSettings && (
        <SettingsPage
          currentUser={currentUser!}
          subscriptionTier={subscriptionTier}
          onClose={() => setShowSettings(false)}
          onLogout={handleLogout}
          onUpgrade={(tier) => { setSubscriptionTier(tier); setShowSettings(false); }}
          onUserUpdate={() => setAuthUser(webAuthService.getUser())}
        />
      )}
    </Layout>
  );
};

export default App;
