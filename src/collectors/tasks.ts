import { TaskItem, BriefingSection } from '../core/types.js';
import { readFile } from 'fs/promises';
import { join } from 'path';

// LifeOS task sources
const WORKSPACE_ROOT = process.env.WORKSPACE_ROOT || '/root/.openclaw/workspace';
const LIFEOS_TASKS_PATH = join(WORKSPACE_ROOT, 'lifeos', 'tasks.json');
const MEMORY_PATH = join(WORKSPACE_ROOT, 'MEMORY.md');
const TODO_PATH = join(WORKSPACE_ROOT, 'TODO.md');

interface RawTask {
  id?: string;
  title: string;
  due?: string;
  due_date?: string;
  priority?: 'high' | 'medium' | 'low';
  done?: boolean;
  completed?: boolean;
}

/**
 * Get today's tasks from LifeOS store or workspace files
 */
export async function getTodayTasks(): Promise<TaskItem[]> {
  const allTasks: TaskItem[] = [];
  
  // Try multiple sources in priority order
  const jsonTasks = await loadFromLifeOSStore();
  const markdownTasks = await loadFromMarkdownFiles();
  
  allTasks.push(...jsonTasks, ...markdownTasks);
  
  // Filter to today's tasks and overdue
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  
  const relevantTasks = allTasks.filter(task => {
    if (!task.due_date) return true; // Undated tasks are always relevant
    const dueDate = new Date(task.due_date);
    return dueDate < tomorrow; // Due today or overdue
  });
  
  // Mark overdue and sort by priority
  return prioritizeTasks(relevantTasks);
}

/**
 * Load tasks from LifeOS JSON store if available
 */
async function loadFromLifeOSStore(): Promise<TaskItem[]> {
  try {
    const content = await readFile(LIFEOS_TASKS_PATH, 'utf-8');
    const data = JSON.parse(content);
    const tasks: RawTask[] = Array.isArray(data) ? data : data.tasks || [];
    
    return tasks
      .filter(t => !t.done && !t.completed)
      .map((t, idx) => ({
        id: t.id || `lifeos-${idx}`,
        title: t.title,
        due_date: t.due || t.due_date,
        priority: t.priority || 'medium',
        is_overdue: isOverdue(t.due || t.due_date),
        source: 'lifeos'
      }));
  } catch {
    // Store doesn't exist or invalid - that's fine
    return [];
  }
}

/**
 * Load tasks from MEMORY.md and TODO.md
 */
async function loadFromMarkdownFiles(): Promise<TaskItem[]> {
  const tasks: TaskItem[] = [];
  
  // Parse TODO.md if exists
  try {
    const todoContent = await readFile(TODO_PATH, 'utf-8');
    tasks.push(...parseMarkdownTasks(todoContent, 'todo.md'));
  } catch {
    // File doesn't exist
  }
  
  // Parse task section from MEMORY.md if exists
  try {
    const memoryContent = await readFile(MEMORY_PATH, 'utf-8');
    const taskSection = extractTaskSection(memoryContent);
    if (taskSection) {
      tasks.push(...parseMarkdownTasks(taskSection, 'memory'));
    }
  } catch {
    // File doesn't exist
  }
  
  return tasks;
}

/**
 * Extract task-related sections from MEMORY.md
 */
function extractTaskSection(content: string): string | null {
  // Look for sections that might contain tasks
  const patterns = [
    /## (?:Tasks|TODO|Action Items|Open Threads)([\s\S]*?)(?=\n## |$)/i,
    /### (?:Tasks|TODO|Action Items|Open Threads)([\s\S]*?)(?=\n### |\n## |$)/i
  ];
  
  for (const pattern of patterns) {
    const match = content.match(pattern);
    if (match) return match[1];
  }
  
  return null;
}

/**
 * Parse markdown checkbox tasks
 * Supports: - [ ] Task @due(2026-02-01) !high
 */
function parseMarkdownTasks(content: string, source: string): TaskItem[] {
  const tasks: TaskItem[] = [];
  const lines = content.split('\n');
  
  // Match uncompleted tasks: - [ ] or * [ ]
  const taskPattern = /^[\s]*[-*]\s*\[\s*\]\s*(.+)$/;
  
  lines.forEach((line, idx) => {
    const match = line.match(taskPattern);
    if (!match) return;
    
    let title = match[1].trim();
    let dueDate: string | undefined;
    let priority: 'high' | 'medium' | 'low' = 'medium';
    
    // Extract due date: @due(2026-02-01) or due:2026-02-01
    const dueMatch = title.match(/@due\(([^)]+)\)|due:(\S+)/i);
    if (dueMatch) {
      dueDate = dueMatch[1] || dueMatch[2];
      title = title.replace(/@due\([^)]+\)|due:\S+/gi, '').trim();
    }
    
    // Extract priority: !high, !medium, !low, or p1, p2, p3
    const priorityMatch = title.match(/!(high|medium|low)|p([123])/i);
    if (priorityMatch) {
      if (priorityMatch[1]) {
        priority = priorityMatch[1].toLowerCase() as 'high' | 'medium' | 'low';
      } else if (priorityMatch[2]) {
        priority = { '1': 'high', '2': 'medium', '3': 'low' }[priorityMatch[2]] as 'high' | 'medium' | 'low';
      }
      title = title.replace(/!(high|medium|low)|p[123]/gi, '').trim();
    }
    
    tasks.push({
      id: `${source}-${idx}`,
      title,
      due_date: dueDate,
      priority,
      is_overdue: isOverdue(dueDate),
      source
    });
  });
  
  return tasks;
}

/**
 * Check if a date is overdue
 */
function isOverdue(dateStr?: string): boolean {
  if (!dateStr) return false;
  const dueDate = new Date(dateStr);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return dueDate < today;
}

/**
 * Prioritize tasks by urgency and importance
 * Order: Overdue high > Overdue medium > Overdue low > Today high > Today medium > Today low > Undated
 */
function prioritizeTasks(tasks: TaskItem[]): TaskItem[] {
  const priorityScore = (task: TaskItem): number => {
    let score = 0;
    
    // Priority weight (higher = more important)
    const priorityWeight = { high: 300, medium: 200, low: 100 };
    score += priorityWeight[task.priority];
    
    // Overdue tasks get highest urgency
    if (task.is_overdue) {
      score += 1000;
    } else if (task.due_date) {
      // Due today
      score += 500;
    }
    // Undated tasks have lowest urgency
    
    return score;
  };
  
  return [...tasks].sort((a, b) => priorityScore(b) - priorityScore(a));
}

/**
 * Format tasks as a briefing section
 */
export function formatTaskSection(tasks: TaskItem[]): BriefingSection {
  if (tasks.length === 0) {
    return {
      title: 'Tasks',
      emoji: '✅',
      content: 'No tasks for today',
      priority: 2
    };
  }
  
  const overdueTasks = tasks.filter(t => t.is_overdue);
  const todayTasks = tasks.filter(t => !t.is_overdue);
  
  const lines: string[] = [];
  
  // Overdue section with warning
  if (overdueTasks.length > 0) {
    lines.push('⚠️ **Overdue:**');
    overdueTasks.forEach(t => {
      const marker = getPriorityMarker(t.priority);
      const daysOverdue = t.due_date ? getDaysOverdue(t.due_date) : 0;
      const warning = daysOverdue > 1 ? ` (${daysOverdue}d overdue)` : ' (overdue)';
      lines.push(`${marker} ${t.title}${warning}`);
    });
    lines.push('');
  }
  
  // Today's tasks
  if (todayTasks.length > 0) {
    if (overdueTasks.length > 0) {
      lines.push('📋 **Today:**');
    }
    todayTasks.forEach(t => {
      const marker = getPriorityMarker(t.priority);
      lines.push(`${marker} ${t.title}`);
    });
  }
  
  // Expanded view shows sources
  const expandedLines = tasks.map(t => {
    const marker = getPriorityMarker(t.priority);
    const overdue = t.is_overdue ? ' ⚠️' : '';
    const due = t.due_date ? ` (due: ${t.due_date})` : '';
    return `${marker} ${t.title}${overdue}${due} [${t.source}]`;
  });
  
  return {
    title: 'Tasks',
    emoji: overdueTasks.length > 0 ? '⚠️' : '📋',
    content: lines.join('\n'),
    priority: overdueTasks.length > 0 ? 1 : 2, // Boost priority if overdue
    expandable: true,
    expanded_content: expandedLines.join('\n')
  };
}

function getPriorityMarker(priority: 'high' | 'medium' | 'low'): string {
  return {
    high: '🔴',
    medium: '🟡',
    low: '🟢'
  }[priority];
}

function getDaysOverdue(dateStr: string): number {
  const dueDate = new Date(dateStr);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffMs = today.getTime() - dueDate.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}
