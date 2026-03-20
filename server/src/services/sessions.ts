/**
 * Session persistence using minns structured memory.
 * Falls back to in-memory storage if minns is unavailable.
 */
import { createClient } from 'minns-sdk';
import { config } from '../config.js';

const client = createClient(config.minnsApiKey, {
  agentId: config.agentId,
  sessionId: config.sessionId,
});

interface ChatEntry {
  role: 'user' | 'assistant';
  content: string;
}

const MAX_HISTORY = 20;
const SESSION_PREFIX = 'shopify:chat:';

// In-memory fallback
const memoryStore = new Map<string, ChatEntry[]>();

/**
 * Load a chat session. Tries minns structured memory first,
 * falls back to in-memory cache.
 */
export async function getSession(sessionId: string): Promise<ChatEntry[]> {
  const key = SESSION_PREFIX + sessionId;

  // Check in-memory cache first (faster)
  if (memoryStore.has(key)) {
    return memoryStore.get(key)!;
  }

  // Try loading from minns structured memory
  try {
    const result = await client.getStructuredMemory(key) as any;
    if (result?.template) {
      // Extract data from the template
      const data = result.template.Tree?.nodes?.history
        ?? result.template;
      if (Array.isArray(data)) {
        memoryStore.set(key, data);
        return data;
      }
    }
  } catch {
    // Not found or minns unavailable
  }

  const empty: ChatEntry[] = [];
  memoryStore.set(key, empty);
  return empty;
}

/**
 * Save a chat session to both in-memory cache and minns structured memory.
 */
export async function saveSession(sessionId: string, history: ChatEntry[]): Promise<void> {
  const key = SESSION_PREFIX + sessionId;

  // Trim to max length
  const trimmed = history.length > MAX_HISTORY
    ? history.slice(history.length - MAX_HISTORY)
    : history;

  // Always update in-memory cache
  memoryStore.set(key, trimmed);

  // Persist to minns (fire and forget — don't block the response)
  try {
    await client.upsertStructuredMemory({
      key,
      template: {
        Tree: {
          nodes: { history: trimmed as any },
          provenance: 'shopify-agent-chat',
        },
      } as any,
    });
  } catch {
    // Persistence failed — in-memory cache still works
  }
}

/**
 * Add an entry to a session and persist.
 */
export async function pushToSession(
  sessionId: string,
  entry: ChatEntry,
): Promise<ChatEntry[]> {
  const history = await getSession(sessionId);
  history.push(entry);
  await saveSession(sessionId, history);
  return history;
}

/**
 * Clear a session.
 */
export async function clearSession(sessionId: string): Promise<void> {
  const key = SESSION_PREFIX + sessionId;
  memoryStore.delete(key);

  try {
    await client.deleteStructuredMemory(key);
  } catch {
    // Not found or minns unavailable
  }
}
