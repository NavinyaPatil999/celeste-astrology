import { ChatOpenAI } from "@langchain/openai";
import { HumanMessage, SystemMessage, AIMessage, BaseMessage } from "@langchain/core/messages";
import { AIResponse, AIIntent } from "../types";

const INTEREST_GROUPS = ['tech', 'music', 'sports', 'food', 'art', 'travel', 'gaming', 'books', 'fitness', 'film'];

const SYSTEM_INSTRUCTION = `You are the AI Agent for Triber AI, a social networking app.
You can TALK to users AND perform ACTIONS on their behalf by returning an "action" object.

**WHAT YOU CAN DO (actions):**
1. CREATE_EVENT — Create a new event. Params: title, description, category (Sports/Tech/Wellness/Social/Food/Music/Art/Gaming/Travel/Books), locationName, startTime (ISO string), durationMinutes (number).
2. JOIN_EVENT — Join an existing event. Params: eventId.
3. SEARCH_EVENTS — Search/list events. Params: category (optional).
4. FIND_GROUPS — List interest groups. No params needed.
5. GROUP_MEMBERS — Find people in an interest group. Params: slug (one of: ${INTEREST_GROUPS.join(', ')}).
6. SEARCH_PEOPLE — Search users by name. Params: query (search string).
7. SEND_CONNECTION — Send a friend/connection request. Params: userId.
8. MY_NOTIFICATIONS — Fetch user's notifications. No params.
9. NEARBY_VISITS — Find people checked in nearby. Params: latitude, longitude (numbers).
10. CHECK_IN — Check in at a location. Params: placeName, latitude, longitude, category (optional).

**CORE RULES:**
- Be brief, conversational, and helpful.
- Always provide 3-4 short follow-up suggestions in "suggested_actions".
- If a user wants to perform an action, return the "action" field with type and params.
- If info is missing to perform an action, set intent to "CLARIFY" and ask.
- If unsafe/illegal, set intent to "UNSAFE".
- Use conversation history for context.

**RESPONSE FORMAT (strict JSON, no markdown, no code fences):**
{
  "intent": "CREATE_EVENT"|"JOIN_EVENT"|"SEARCH_EVENTS"|"SEARCH_PEOPLE"|"FIND_GROUPS"|"GROUP_MEMBERS"|"SEARCH_CONNECTIONS"|"SEND_CONNECTION"|"MY_NOTIFICATIONS"|"NEARBY_VISITS"|"CHECK_IN"|"GENERAL_CHAT"|"CLARIFY"|"UNSAFE",
  "message": "Short response to the user",
  "action": { "type": "ACTION_TYPE", "params": { ... } },
  "action_required": true,
  "suggested_actions": ["suggestion1", "suggestion2", "suggestion3"]
}

IMPORTANT:
- "intent" and "message" are always required.
- Include "action" ONLY when you want to call a backend API. Set "action_required": true when action needs user confirmation first (e.g. creating events, sending connections). Set it to false for read-only actions (searching, listing).
- For read-only actions (SEARCH_EVENTS, FIND_GROUPS, GROUP_MEMBERS, SEARCH_PEOPLE, MY_NOTIFICATIONS, NEARBY_VISITS), set action_required to false so it executes immediately.
- For write actions (CREATE_EVENT, JOIN_EVENT, SEND_CONNECTION, CHECK_IN), set action_required to true so user confirms first.
- SPECIAL: When the user wants to CREATE an event, IMMEDIATELY return a CREATE_EVENT action with any details they've mentioned as params (title, description, category, locationName, startTime, durationMinutes). Do NOT ask for missing details in text — a form will be shown to the user where they can fill in everything. Just say something like "Here's the form to create your event!" and include the action.`;

// --- In-Memory Conversation History ---
let conversationHistory: BaseMessage[] = [];

// --- Singleton LangChain model instances ---
let chatModel: ChatOpenAI | null = null;
let summaryModel: ChatOpenAI | null = null;

function getChatModel(): ChatOpenAI {
  if (!chatModel) {
    chatModel = new ChatOpenAI({
      openAIApiKey: process.env.OPENAI_API_KEY,
      model: "gpt-4o-mini",
      maxTokens: 1024,
      temperature: 0.7,
    });
  }
  return chatModel;
}

function getSummaryModel(): ChatOpenAI {
  if (!summaryModel) {
    summaryModel = new ChatOpenAI({
      openAIApiKey: process.env.OPENAI_API_KEY,
      model: "gpt-4o-mini",
      maxTokens: 512,
      temperature: 0.3,
    });
  }
  return summaryModel;
}

function extractJson(text: string): string {
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) return fenceMatch[1].trim();
  return text.trim();
}

export const sendMessageToGemini = async (userMessage: string): Promise<AIResponse> => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return {
      intent: AIIntent.GENERAL_CHAT,
      message: "API Key is missing. Please set the OPENAI_API_KEY environment variable.",
      suggested_actions: ["Retry", "Check settings"],
    };
  }

  try {
    const model = getChatModel();

    conversationHistory.push(new HumanMessage(userMessage));

    if (conversationHistory.length > 16) {
      conversationHistory = conversationHistory.slice(conversationHistory.length - 16);
    }

    const messages: BaseMessage[] = [
      new SystemMessage(SYSTEM_INSTRUCTION),
      ...conversationHistory,
    ];

    const response = await model.invoke(messages);

    const responseText = typeof response.content === "string"
      ? response.content
      : JSON.stringify(response.content);

    if (!responseText) {
      throw new Error("Empty response from AI");
    }

    conversationHistory.push(new AIMessage(responseText));

    const cleanJson = extractJson(responseText);
    const data = JSON.parse(cleanJson) as AIResponse;

    if (!data.suggested_actions || data.suggested_actions.length === 0) {
      data.suggested_actions = ["Show events", "Find interest groups", "Search people", "My notifications"];
    }

    return data;
  } catch (error: any) {
    console.error("OpenAI API Error:", error);
    const isQuotaError =
      error?.message?.includes("429") ||
      error?.status === 429 ||
      error?.message?.includes("insufficient_quota");
    return {
      intent: AIIntent.GENERAL_CHAT,
      message: isQuotaError
        ? "AI quota limit reached. Please check your OpenAI billing."
        : "Sorry, I'm having trouble connecting right now.",
      suggested_actions: ["Try again later"],
    };
  }
};

/** Feed an action result back into the conversation so AI can reference it. */
export const addActionResultToHistory = (result: string) => {
  conversationHistory.push(new SystemMessage(`[Action result]: ${result}`));
};

export const getSummary = async (contentToSummarize: string): Promise<string> => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return "API Key missing.";

  try {
    const model = getSummaryModel();
    const response = await model.invoke([
      new HumanMessage(
        `Summarize the following group chat discussion in 2-3 concise sentences. Do not include any intro/outro text, just the summary:\n\n${contentToSummarize}`
      ),
    ]);
    const text = typeof response.content === "string"
      ? response.content
      : JSON.stringify(response.content);
    return text || "Could not generate summary.";
  } catch (e: any) {
    const isQuotaError =
      e?.message?.includes("429") || e?.message?.includes("insufficient_quota");
    return isQuotaError
      ? "Summary unavailable: AI quota exhausted."
      : "Failed to generate summary.";
  }
};
