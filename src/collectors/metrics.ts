/**
 * Metrics Summary Collector
 * US-004: Aggregate key metrics from other systems
 * 
 * Pulls from:
 * - Omo Metrics (TVL, APY, user count)
 * - Social Growth (followers, engagement)
 * - Fundraising Pipeline (deal count, stage distribution)
 */

// Types for metrics collection
export interface MetricValue {
  current: number;
  previous: number;
  delta: number;
  delta_pct: number;
}

export interface OmoMetrics {
  total_tvl: MetricValue;
  avg_apy: MetricValue;
  active_users: MetricValue;
  net_flow_24h: number;  // deposits - withdrawals
}

export interface SocialMetrics {
  twitter_followers: MetricValue;
  discord_members: MetricValue;
  engagement_rate: MetricValue;
}

export interface PipelineMetrics {
  total_deals: MetricValue;
  active_deals: number;       // not in 'lost' stage
  hot_deals: number;          // heat_level >= 4
  stage_distribution: Record<string, number>;
}

export interface KeyMetrics {
  timestamp: string;
  omo: OmoMetrics;
  social: SocialMetrics;
  pipeline: PipelineMetrics;
  highlights: MetricHighlight[];
}

export interface MetricHighlight {
  metric: string;
  emoji: string;
  message: string;
  is_positive: boolean;
}

// Thresholds for significant changes
const THRESHOLDS = {
  tvl_change_pct: 5,         // 5% change is significant
  follower_change_pct: 3,    // 3% follower change
  engagement_change_pct: 20, // 20% engagement change
  deal_added: 1,             // Any new deal is notable
};

/**
 * Calculate metric value with delta from previous day
 */
function calculateMetricValue(current: number, previous: number): MetricValue {
  const delta = current - previous;
  const delta_pct = previous > 0 ? ((delta / previous) * 100) : 0;
  
  return {
    current,
    previous,
    delta,
    delta_pct: Math.round(delta_pct * 100) / 100, // 2 decimal places
  };
}

/**
 * Fetch Omo Protocol metrics
 * In production, would call omo-metrics API
 */
async function fetchOmoMetrics(): Promise<OmoMetrics> {
  // Placeholder - would integrate with omo-metrics system
  // Example: import from '../../../omo-metrics/src/collectors/vault-metrics.js'
  
  const today = {
    total_tvl: 2_450_000,
    avg_apy: 12.5,
    active_users: 1_847,
    deposits_24h: 125_000,
    withdrawals_24h: 45_000,
  };
  
  const yesterday = {
    total_tvl: 2_380_000,
    avg_apy: 12.3,
    active_users: 1_792,
  };
  
  return {
    total_tvl: calculateMetricValue(today.total_tvl, yesterday.total_tvl),
    avg_apy: calculateMetricValue(today.avg_apy, yesterday.avg_apy),
    active_users: calculateMetricValue(today.active_users, yesterday.active_users),
    net_flow_24h: today.deposits_24h - today.withdrawals_24h,
  };
}

/**
 * Fetch Social Growth metrics
 * In production, would call social-growth API
 */
async function fetchSocialMetrics(): Promise<SocialMetrics> {
  // Placeholder - would integrate with social-growth system
  // Example: import from '../../../social-growth/src/analytics/daily.js'
  
  const today = {
    twitter_followers: 15_420,
    discord_members: 3_891,
    engagement_rate: 4.2,
  };
  
  const yesterday = {
    twitter_followers: 15_180,
    discord_members: 3_845,
    engagement_rate: 3.8,
  };
  
  return {
    twitter_followers: calculateMetricValue(today.twitter_followers, yesterday.twitter_followers),
    discord_members: calculateMetricValue(today.discord_members, yesterday.discord_members),
    engagement_rate: calculateMetricValue(today.engagement_rate, yesterday.engagement_rate),
  };
}

/**
 * Fetch Fundraising Pipeline metrics
 * In production, would call fundraising-pipeline API
 */
async function fetchPipelineMetrics(): Promise<PipelineMetrics> {
  // Placeholder - would integrate with fundraising-pipeline system
  // Example: import from '../../../fundraising-pipeline/src/core/investor-db.js'
  
  const today = {
    total_deals: 24,
    active_deals: 18,
    hot_deals: 5,
    stage_distribution: {
      lead: 6,
      intro: 4,
      meeting: 5,
      dd: 3,
      term_sheet: 2,
      close: 2,
      lost: 2,
    },
  };
  
  const yesterday = {
    total_deals: 23,
  };
  
  return {
    total_deals: calculateMetricValue(today.total_deals, yesterday.total_deals),
    active_deals: today.active_deals,
    hot_deals: today.hot_deals,
    stage_distribution: today.stage_distribution,
  };
}

/**
 * Identify significant metric changes
 */
function identifyHighlights(
  omo: OmoMetrics,
  social: SocialMetrics,
  pipeline: PipelineMetrics
): MetricHighlight[] {
  const highlights: MetricHighlight[] = [];
  
  // TVL changes
  if (Math.abs(omo.total_tvl.delta_pct) >= THRESHOLDS.tvl_change_pct) {
    const isPositive = omo.total_tvl.delta > 0;
    highlights.push({
      metric: 'TVL',
      emoji: isPositive ? '📈' : '📉',
      message: `TVL ${isPositive ? 'up' : 'down'} ${Math.abs(omo.total_tvl.delta_pct).toFixed(1)}% ($${formatNumber(Math.abs(omo.total_tvl.delta))})`,
      is_positive: isPositive,
    });
  }
  
  // Net flow highlight (always show if significant)
  if (omo.net_flow_24h > 50_000) {
    highlights.push({
      metric: 'Net Flow',
      emoji: '💰',
      message: `Strong inflows: +$${formatNumber(omo.net_flow_24h)} net`,
      is_positive: true,
    });
  } else if (omo.net_flow_24h < -50_000) {
    highlights.push({
      metric: 'Net Flow',
      emoji: '⚠️',
      message: `Net outflows: $${formatNumber(Math.abs(omo.net_flow_24h))}`,
      is_positive: false,
    });
  }
  
  // Follower growth
  if (Math.abs(social.twitter_followers.delta_pct) >= THRESHOLDS.follower_change_pct) {
    const isPositive = social.twitter_followers.delta > 0;
    highlights.push({
      metric: 'Twitter',
      emoji: isPositive ? '🐦' : '📉',
      message: `${isPositive ? '+' : ''}${social.twitter_followers.delta} followers (${social.twitter_followers.delta_pct.toFixed(1)}%)`,
      is_positive: isPositive,
    });
  }
  
  // Engagement spike
  if (social.engagement_rate.delta_pct >= THRESHOLDS.engagement_change_pct) {
    highlights.push({
      metric: 'Engagement',
      emoji: '🔥',
      message: `Engagement rate spiked to ${social.engagement_rate.current}% (+${social.engagement_rate.delta_pct.toFixed(0)}%)`,
      is_positive: true,
    });
  }
  
  // New deals
  if (pipeline.total_deals.delta >= THRESHOLDS.deal_added) {
    highlights.push({
      metric: 'Pipeline',
      emoji: '🤝',
      message: `${pipeline.total_deals.delta} new deal${pipeline.total_deals.delta > 1 ? 's' : ''} added to pipeline`,
      is_positive: true,
    });
  }
  
  // Hot deals reminder
  if (pipeline.hot_deals >= 3) {
    highlights.push({
      metric: 'Hot Deals',
      emoji: '🔥',
      message: `${pipeline.hot_deals} hot deals requiring attention`,
      is_positive: true,
    });
  }
  
  return highlights;
}

/**
 * Format large numbers for display
 */
function formatNumber(num: number): string {
  if (num >= 1_000_000) {
    return (num / 1_000_000).toFixed(2) + 'M';
  }
  if (num >= 1_000) {
    return (num / 1_000).toFixed(1) + 'K';
  }
  return num.toLocaleString();
}

/**
 * Format delta for display with sign
 */
function formatDelta(value: MetricValue, prefix = ''): string {
  const sign = value.delta >= 0 ? '+' : '';
  const pctStr = value.delta_pct !== 0 ? ` (${sign}${value.delta_pct.toFixed(1)}%)` : '';
  return `${prefix}${formatNumber(value.current)} ${sign}${formatNumber(value.delta)}${pctStr}`;
}

/**
 * Main entry point: Get all key metrics
 */
export async function getKeyMetrics(): Promise<KeyMetrics> {
  const [omo, social, pipeline] = await Promise.all([
    fetchOmoMetrics(),
    fetchSocialMetrics(),
    fetchPipelineMetrics(),
  ]);
  
  const highlights = identifyHighlights(omo, social, pipeline);
  
  return {
    timestamp: new Date().toISOString(),
    omo,
    social,
    pipeline,
    highlights,
  };
}

/**
 * Format metrics as a briefing section
 */
export function formatMetricsSection(metrics: KeyMetrics): string {
  const lines: string[] = [];
  
  // Highlights first (if any)
  if (metrics.highlights.length > 0) {
    lines.push('**Key Changes:**');
    metrics.highlights.forEach(h => {
      lines.push(`${h.emoji} ${h.message}`);
    });
    lines.push('');
  }
  
  // Protocol metrics
  lines.push('**Omo Protocol:**');
  lines.push(`• TVL: ${formatDelta(metrics.omo.total_tvl, '$')}`);
  lines.push(`• APY: ${metrics.omo.avg_apy.current.toFixed(1)}%`);
  lines.push(`• Users: ${formatDelta(metrics.omo.active_users)}`);
  lines.push('');
  
  // Social metrics
  lines.push('**Social:**');
  lines.push(`• Twitter: ${formatDelta(metrics.social.twitter_followers)}`);
  lines.push(`• Discord: ${formatDelta(metrics.social.discord_members)}`);
  lines.push(`• Engagement: ${metrics.social.engagement_rate.current}%`);
  lines.push('');
  
  // Pipeline summary
  lines.push('**Pipeline:**');
  lines.push(`• Total: ${metrics.pipeline.total_deals.current} deals (${metrics.pipeline.active_deals} active)`);
  lines.push(`• Hot deals: ${metrics.pipeline.hot_deals}`);
  
  return lines.join('\n');
}
