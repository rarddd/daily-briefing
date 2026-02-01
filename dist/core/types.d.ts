export interface BriefingSection {
    title: string;
    emoji: string;
    content: string;
    priority: number;
    expandable?: boolean;
    expanded_content?: string;
}
export interface DailyBriefing {
    date: string;
    generated_at: string;
    greeting: string;
    sections: BriefingSection[];
    quick_actions: QuickAction[];
}
export interface QuickAction {
    label: string;
    callback_data: string;
}
export interface CalendarEvent {
    id: string;
    title: string;
    start_time: string;
    end_time: string;
    attendees: string[];
    is_investor_meeting: boolean;
    investor_id?: string;
}
export interface TaskItem {
    id: string;
    title: string;
    due_date?: string;
    priority: 'high' | 'medium' | 'low';
    is_overdue: boolean;
    source: string;
}
//# sourceMappingURL=types.d.ts.map