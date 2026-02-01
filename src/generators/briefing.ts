import { DailyBriefing, BriefingSection, QuickAction, CalendarEvent, TaskItem } from '../core/types.js';
import { getTodayEvents, identifyInvestorMeetings, formatCalendarSection } from '../collectors/calendar.js';

const GREETINGS = [
  'Rise and grind! ☀️',
  'Good morning! 🌅',
  'Let\'s get it! 💪',
  'New day, new wins! ✨',
];

function getGreeting(): string {
  const hour = new Date().getHours();
  const randomGreeting = GREETINGS[Math.floor(Math.random() * GREETINGS.length)];
  
  if (hour < 12) return `Good morning! ${randomGreeting}`;
  if (hour < 17) return `Good afternoon! ${randomGreeting}`;
  return `Good evening! ${randomGreeting}`;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
}

function buildGreetingSection(): BriefingSection {
  const today = new Date();
  return {
    title: 'Good Morning',
    emoji: '☀️',
    content: `*${formatDate(today)}*\n${getGreeting()}`,
    priority: 1,
  };
}

function buildCalendarSection(events: CalendarEvent[]): BriefingSection {
  const formatted = formatCalendarSection(events);
  const investorMeetings = events.filter(e => e.is_investor_meeting);
  
  return {
    title: 'Calendar',
    emoji: '📅',
    content: events.length === 0 
      ? 'Clear schedule today' 
      : `${events.length} event${events.length > 1 ? 's' : ''}${investorMeetings.length ? ` (${investorMeetings.length} 💰)` : ''}`,
    priority: 2,
    expandable: events.length > 0,
    expanded_content: formatted,
  };
}

function buildTasksSection(tasks: TaskItem[]): BriefingSection {
  const overdue = tasks.filter(t => t.is_overdue);
  const high = tasks.filter(t => t.priority === 'high' && !t.is_overdue);
  
  let content = '';
  if (overdue.length) content += `🔴 ${overdue.length} overdue`;
  if (high.length) content += content ? ` • ` : '';
  if (high.length) content += `🟡 ${high.length} high priority`;
  if (!content) content = '✅ All clear!';
  
  const expanded = tasks.slice(0, 5).map(t => {
    const icon = t.is_overdue ? '🔴' : t.priority === 'high' ? '🟡' : '⚪';
    return `${icon} ${t.title}`;
  }).join('\n');
  
  return {
    title: 'Tasks',
    emoji: '✅',
    content,
    priority: 3,
    expandable: tasks.length > 0,
    expanded_content: expanded || 'No tasks',
  };
}

function buildMetricsSection(metrics: Record<string, number>): BriefingSection {
  const items = Object.entries(metrics).slice(0, 3).map(([k, v]) => `${k}: ${v}`);
  
  return {
    title: 'Metrics',
    emoji: '📊',
    content: items.length ? items.join(' • ') : 'No metrics today',
    priority: 4,
    expandable: Object.keys(metrics).length > 3,
    expanded_content: Object.entries(metrics).map(([k, v]) => `• ${k}: ${v}`).join('\n'),
  };
}

function buildContentSection(picks: string[]): BriefingSection {
  return {
    title: 'Content Picks',
    emoji: '📰',
    content: picks.length ? `${picks.length} item${picks.length > 1 ? 's' : ''} curated` : 'Nothing notable',
    priority: 5,
    expandable: picks.length > 0,
    expanded_content: picks.slice(0, 3).map(p => `• ${p}`).join('\n'),
  };
}

function buildWeatherSection(weather: { temp: number; condition: string; high: number; low: number } | null): BriefingSection {
  if (!weather) {
    return {
      title: 'Weather',
      emoji: '🌤️',
      content: 'Weather unavailable',
      priority: 6,
    };
  }
  
  const conditionEmoji: Record<string, string> = {
    sunny: '☀️', clear: '☀️', cloudy: '☁️', rain: '🌧️', 
    storm: '⛈️', snow: '❄️', fog: '🌫️',
  };
  const emoji = conditionEmoji[weather.condition.toLowerCase()] || '🌤️';
  
  return {
    title: 'Weather',
    emoji,
    content: `${emoji} ${weather.temp}° (${weather.low}°-${weather.high}°)`,
    priority: 6,
  };
}

function buildQuickActions(): QuickAction[] {
  return [
    { label: '📅 Expand', callback_data: 'brief_expand_calendar' },
    { label: '✅ Tasks', callback_data: 'brief_expand_tasks' },
    { label: '🔄 Refresh', callback_data: 'brief_refresh' },
  ];
}

function formatBriefingForTelegram(briefing: DailyBriefing): string {
  const lines: string[] = [];
  
  // Greeting section
  const greeting = briefing.sections.find(s => s.title === 'Good Morning');
  if (greeting) lines.push(greeting.content);
  
  lines.push(''); // spacer
  
  // Compact overview
  const sections = briefing.sections
    .filter(s => s.title !== 'Good Morning')
    .sort((a, b) => a.priority - b.priority);
  
  for (const section of sections) {
    lines.push(`${section.emoji} *${section.title}:* ${section.content}`);
  }
  
  return lines.join('\n');
}

export interface BriefingInputs {
  events?: CalendarEvent[];
  tasks?: TaskItem[];
  metrics?: Record<string, number>;
  contentPicks?: string[];
  weather?: { temp: number; condition: string; high: number; low: number } | null;
}

export async function generateBriefing(inputs: BriefingInputs = {}): Promise<DailyBriefing> {
  // Fetch calendar events if not provided
  let events = inputs.events;
  if (!events) {
    events = await getTodayEvents();
    events = identifyInvestorMeetings(events);
  }
  
  const tasks = inputs.tasks || [];
  const metrics = inputs.metrics || {};
  const contentPicks = inputs.contentPicks || [];
  const weather = inputs.weather ?? null;
  
  const sections: BriefingSection[] = [
    buildGreetingSection(),
    buildCalendarSection(events),
    buildTasksSection(tasks),
    buildMetricsSection(metrics),
    buildContentSection(contentPicks),
    buildWeatherSection(weather),
  ];
  
  const briefing: DailyBriefing = {
    date: new Date().toISOString().split('T')[0],
    generated_at: new Date().toISOString(),
    greeting: getGreeting(),
    sections,
    quick_actions: buildQuickActions(),
  };
  
  return briefing;
}

export function renderBriefing(briefing: DailyBriefing): string {
  return formatBriefingForTelegram(briefing);
}

export function expandSection(briefing: DailyBriefing, sectionTitle: string): string | null {
  const section = briefing.sections.find(s => s.title.toLowerCase() === sectionTitle.toLowerCase());
  if (!section?.expandable) return null;
  return section.expanded_content || null;
}
