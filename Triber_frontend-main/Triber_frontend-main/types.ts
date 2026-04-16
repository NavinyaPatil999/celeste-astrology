// Data Models

export type SubscriptionTier = 'free' | 'basic' | 'pro';

export interface User {
  id: string;
  name: string;
  avatar: string;
  bio?: string;
  interests: string[];
  photos?: string[];
  profession?: string;
  age?: number;
  dob?: string; // Date of birth
  gender?: string;
  education?: string;
  interestRatings?: Record<string, number>; // e.g. {'Tech': 5, 'Design': 4}
  connectionsCount?: number;
  distance?: number; // Distance in miles/km
  distanceMeters?: number; // Distance in meters
  isProfilePublic?: boolean;
  locationSharingEnabled?: boolean;
  showOnlineStatus?: boolean;
  showInSearchResults?: boolean;
  allowConnectionRequestNotifications?: boolean;
  allowEventUpdateNotifications?: boolean;
  allowMessageNotifications?: boolean;
  allowAiSuggestionNotifications?: boolean;
  allowEmailNotifications?: boolean;
}

export interface Visit {
  id: string;
  placeName: string;
  timestamp: string; // ISO string start time
  endTime?: string; // ISO string end time
  description: string;
  category: string;
  attendees: User[];
  groups: Group[];
  latitude?: number;
  longitude?: number;
  placeId?: string;
  formattedAddress?: string;
  checkInTime?: string;
  checkOutTime?: string;
}

export interface Group {
  id: string;
  name: string;
  avatar: string;
  members: number;
  description?: string;
}

export interface Post {
  id: string;
  groupId: string;
  author: User;
  content: string;
  timestamp: string;
  likes: number;
  comments: Comment[];
  isLikedByMe?: boolean;
}

export interface Comment {
  id: string;
  author: User;
  content: string;
  timestamp: string;
}

export interface Event {
  id: string;
  title: string;
  time: string;
  location: string;
  attendees: number;
  hostId: string;
  description: string;
  category: string;
  image?: string;
  duration?: string; // e.g. "2 hours"
  minRating?: number; // 0-5, 0 means open to all
}

export interface Chat {
  id: string;
  name: string;
  lastMessage: string;
  timestamp: string;
  unread: number;
  type: 'direct' | 'group';
  avatar: string;
  description?: string;
  /** The other user's ID for direct chats — used to prevent duplicate chats */
  otherUserId?: string;
}

export interface Message {
  id: string;
  senderId: string;
  text: string;
  timestamp: string;
  isAi?: boolean;
  status?: 'sent' | 'delivered' | 'read';
}

// AI Agent Types

export enum AIIntent {
  CREATE_EVENT = 'CREATE_EVENT',
  JOIN_EVENT = 'JOIN_EVENT',
  SEARCH_EVENTS = 'SEARCH_EVENTS',
  SEARCH_PEOPLE = 'SEARCH_PEOPLE',
  FIND_GROUPS = 'FIND_GROUPS',
  GROUP_MEMBERS = 'GROUP_MEMBERS',
  SEARCH_CONNECTIONS = 'SEARCH_CONNECTIONS',
  SEND_CONNECTION = 'SEND_CONNECTION',
  MY_NOTIFICATIONS = 'MY_NOTIFICATIONS',
  NEARBY_VISITS = 'NEARBY_VISITS',
  CHECK_IN = 'CHECK_IN',
  GENERAL_CHAT = 'GENERAL_CHAT',
  CLARIFY = 'CLARIFY',
  UNSAFE = 'UNSAFE',
}

/** Action the AI wants to perform by calling a backend API */
export interface AIAction {
  type: 'CREATE_EVENT' | 'JOIN_EVENT' | 'SEARCH_EVENTS' | 'FIND_GROUPS' | 'GROUP_MEMBERS' |
        'SEARCH_PEOPLE' | 'SEND_CONNECTION' | 'MY_NOTIFICATIONS' | 'NEARBY_VISITS' | 'CHECK_IN';
  params: Record<string, any>;
}

export interface AIResponse {
  intent: AIIntent;
  message: string; // The text to display to the user
  action?: AIAction; // Action to execute via backend API
  proposals?: Event[]; // Events found or suggested
  clarification_question?: string; // If intent is CLARIFY
  safety_flag?: boolean;
  action_required?: boolean; // If true, show confirm/cancel buttons
  suggested_actions?: string[]; // Dynamic suggestions for the user
}
