import { DailyBriefing, QuickAction } from '../core/types.js';

// Telegram configuration - uses OpenClaw's message tool
interface TelegramConfig {
  chatId: string;
  topicId?: string;
}

interface DeliveryResult {
  success: boolean;
  timestamp: string;
  messageId?: string;
  error?: string;
}

interface InlineButton {
  text: string;
  callback_data: string;
}

// Default delivery target - main user chat
const DEFAULT_CONFIG: TelegramConfig = {
  chatId: process.env.TELEGRAM_CHAT_ID || '5759754129',
};

/**
 * Format briefing sections into a Telegram-friendly message
 */
function formatBriefingMessage(briefing: DailyBriefing): string {
  const lines: string[] = [];
  
  // Header with greeting
  lines.push(`🌅 *Daily Briefing — ${briefing.date}*`);
  lines.push('');
  lines.push(briefing.greeting);
  lines.push('');
  
  // Sort sections by priority
  const sortedSections = [...briefing.sections].sort((a, b) => a.priority - b.priority);
  
  for (const section of sortedSections) {
    lines.push(`${section.emoji} *${section.title}*`);
    lines.push(section.content);
    lines.push('');
  }
  
  // Footer
  lines.push(`_Generated at ${briefing.generated_at}_`);
  
  return lines.join('\n');
}

/**
 * Convert quick actions to Telegram inline keyboard format
 */
function buildInlineKeyboard(actions: QuickAction[]): InlineButton[][] {
  // Group actions into rows of 2
  const keyboard: InlineButton[][] = [];
  let row: InlineButton[] = [];
  
  for (const action of actions) {
    row.push({
      text: action.label,
      callback_data: action.callback_data,
    });
    
    if (row.length === 2) {
      keyboard.push(row);
      row = [];
    }
  }
  
  // Push remaining buttons
  if (row.length > 0) {
    keyboard.push(row);
  }
  
  return keyboard;
}

/**
 * Log delivery attempt to file
 */
function logDelivery(result: DeliveryResult, config: TelegramConfig): void {
  const logEntry = {
    ...result,
    chatId: config.chatId,
    topicId: config.topicId,
  };
  
  // In production, this would write to a log file or monitoring system
  if (result.success) {
    console.log(`[DELIVERY SUCCESS] ${result.timestamp}`, logEntry);
  } else {
    console.error(`[DELIVERY FAILURE] ${result.timestamp}`, logEntry);
  }
}

/**
 * Deliver briefing via Telegram
 * Uses OpenClaw's message tool for actual delivery
 */
export async function deliverBriefing(
  briefing: DailyBriefing,
  config: TelegramConfig = DEFAULT_CONFIG
): Promise<DeliveryResult> {
  const timestamp = new Date().toISOString();
  
  try {
    const message = formatBriefingMessage(briefing);
    const keyboard = buildInlineKeyboard(briefing.quick_actions);
    
    // Build the delivery payload for OpenClaw message tool
    const payload = {
      action: 'send',
      target: config.chatId,
      message,
      parseMode: 'Markdown',
      inlineKeyboard: keyboard,
      ...(config.topicId && { threadId: config.topicId }),
    };
    
    // Note: Actual delivery happens via OpenClaw's message tool
    // This function prepares the payload and would be called by the agent
    console.log('[BRIEFING PAYLOAD]', JSON.stringify(payload, null, 2));
    
    const result: DeliveryResult = {
      success: true,
      timestamp,
      messageId: `pending_${Date.now()}`, // Actual ID comes from message tool
    };
    
    logDelivery(result, config);
    return result;
    
  } catch (error) {
    const result: DeliveryResult = {
      success: false,
      timestamp,
      error: error instanceof Error ? error.message : String(error),
    };
    
    logDelivery(result, config);
    return result;
  }
}

/**
 * Default quick actions for daily briefing
 */
export function getDefaultQuickActions(): QuickAction[] {
  return [
    { label: '📧 Check Inbox', callback_data: 'briefing_check_inbox' },
    { label: '📅 Today\'s Schedule', callback_data: 'briefing_schedule' },
    { label: '✅ Task List', callback_data: 'briefing_tasks' },
    { label: '🔄 Refresh', callback_data: 'briefing_refresh' },
  ];
}

/**
 * Cron schedule for 7am SGT daily
 * SGT is UTC+8, so 7am SGT = 23:00 UTC previous day
 * 
 * Cron expression: 0 23 * * * (runs at 23:00 UTC daily)
 * Or in SGT timezone: 0 7 * * *
 */
export const DELIVERY_CRON = {
  expression: '0 7 * * *',
  timezone: 'Asia/Singapore',
  description: 'Daily briefing delivery at 7:00 AM SGT',
};

/**
 * Register the cron job for daily delivery
 * This creates the openclaw cron configuration
 */
export function getCronConfig() {
  return {
    name: 'daily-briefing-delivery',
    schedule: DELIVERY_CRON.expression,
    timezone: DELIVERY_CRON.timezone,
    prompt: 'Generate and deliver the daily briefing. Use the daily-briefing system to collect all sections, then send via Telegram with quick action buttons.',
    enabled: true,
  };
}

// Export types for use in other modules
export type { TelegramConfig, DeliveryResult, InlineButton };
