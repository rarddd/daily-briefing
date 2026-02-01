import { CalendarEvent } from '../core/types.js';

// Google Calendar API credentials would be loaded from env
const CALENDAR_ID = 'ali@omoprotocol.ai';

export async function getTodayEvents(): Promise<CalendarEvent[]> {
  // Note: In production, use Google Calendar API
  // This creates the interface for integration
  
  const today = new Date();
  const startOfDay = new Date(today.setHours(0, 0, 0, 0)).toISOString();
  const endOfDay = new Date(today.setHours(23, 59, 59, 999)).toISOString();
  
  // Placeholder - would fetch from Google Calendar
  const events: CalendarEvent[] = [];
  
  return events;
}

export function identifyInvestorMeetings(events: CalendarEvent[]): CalendarEvent[] {
  const investorKeywords = ['investor', 'vc', 'fund', 'partner', 'capital'];
  
  return events.map(event => {
    const titleLower = event.title.toLowerCase();
    const isInvestorMeeting = investorKeywords.some(k => titleLower.includes(k));
    return { ...event, is_investor_meeting: isInvestorMeeting };
  });
}

export function formatCalendarSection(events: CalendarEvent[]): string {
  if (events.length === 0) return '📅 No meetings today';
  
  return events.map(e => {
    const time = new Date(e.start_time).toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
    const marker = e.is_investor_meeting ? '💰' : '📅';
    return `${marker} ${time} — ${e.title}`;
  }).join('\n');
}
