import { useQuery } from '@tanstack/react-query'
import { Users, Globe, Clock, BarChart3, Loader2, Monitor } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'

interface AccessStats {
  total_requests: number
  last_24h_requests: number
  avg_duration_ms: number
  unique_visitors: number
  unique_visitors_24h: number
  top_paths: { path: string; count: number }[]
  top_ips: { ip: string; count: number }[]
  top_agents: { agent: string; count: number }[]
  status_codes: { code: number; count: number }[]
  hourly: { hour: string; count: number }[]
}

function StatCard({ icon: Icon, label, value }: { icon: typeof Users; label: string; value: string | number }) {
  return (
    <Card>
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-primary/10 p-2.5">
            <Icon className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="text-sm text-text-secondary">{label}</p>
            <p className="text-xl font-bold">{value}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function HourlyChart({ data }: { data: AccessStats['hourly'] }) {
  if (!data.length) return <p className="text-sm text-text-secondary">No data yet</p>

  const max = Math.max(...data.map(d => d.count))

  return (
    <div className="flex items-end gap-[3px] h-32">
      {data.map((d) => {
        const height = max > 0 ? (d.count / max) * 100 : 0
        const hour = new Date(d.hour).toLocaleTimeString([], { hour: 'numeric' })
        return (
          <div key={d.hour} className="flex-1 flex flex-col items-center gap-1 min-w-0">
            <span className="text-[10px] text-text-secondary">{d.count}</span>
            <div
              className="w-full rounded-t bg-primary/70 hover:bg-primary transition-colors min-h-[2px]"
              style={{ height: `${height}%` }}
              title={`${hour}: ${d.count} requests`}
            />
            <span className="text-[10px] text-text-muted truncate w-full text-center">{hour}</span>
          </div>
        )
      })}
    </div>
  )
}

function RankedList({ items, labelKey, countKey }: { items: Record<string, any>[]; labelKey: string; countKey: string }) {
  if (!items.length) return <p className="text-sm text-text-secondary">No data yet</p>

  const max = items[0]?.[countKey] || 1

  return (
    <div className="space-y-2">
      {items.map((item, i) => (
        <div key={i}>
          <div className="flex justify-between text-sm mb-1">
            <span className="truncate mr-2 text-text-primary" title={item[labelKey]}>
              {item[labelKey]}
            </span>
            <span className="text-text-secondary shrink-0">{item[countKey].toLocaleString()}</span>
          </div>
          <div className="h-1.5 rounded-full bg-surface-alt overflow-hidden">
            <div
              className="h-full rounded-full bg-primary/60"
              style={{ width: `${(item[countKey] / max) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

function shortenAgent(agent: string): string {
  // Extract just the browser/bot name
  if (agent.includes('curl')) return 'curl'
  if (agent.includes('CloudFlare')) return 'Cloudflare Bot'
  if (agent.includes('Googlebot')) return 'Googlebot'
  if (agent.includes('bingbot')) return 'Bingbot'
  const match = agent.match(/(Chrome|Firefox|Safari|Edge|Opera|OPR)\/[\d.]+/)
  if (match) return match[0]
  if (agent.length > 50) return agent.slice(0, 47) + '...'
  return agent
}

export default function Visitors() {
  const { data: stats, isLoading } = useQuery<AccessStats>({
    queryKey: ['access-stats'],
    queryFn: async () => {
      const res = await fetch('/api/access-logs/stats')
      if (!res.ok) throw new Error('Failed to fetch stats')
      return res.json()
    },
    refetchInterval: 30000,
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (!stats) return null

  return (
    <div>
      <h1 className="text-2xl sm:text-3xl font-bold mb-4 sm:mb-6">Visitor Stats</h1>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <StatCard icon={BarChart3} label="Total Requests" value={stats.total_requests.toLocaleString()} />
        <StatCard icon={Clock} label="Last 24h" value={stats.last_24h_requests.toLocaleString()} />
        <StatCard icon={Users} label="Unique Visitors" value={stats.unique_visitors.toLocaleString()} />
        <StatCard icon={Globe} label="Visitors (24h)" value={stats.unique_visitors_24h.toLocaleString()} />
      </div>

      {/* Hourly traffic chart */}
      <Card className="mt-4 md:mt-6">
        <CardContent className="p-4 sm:p-6">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-semibold">Requests (Last 24h)</h3>
            <span className="ml-auto text-sm text-text-secondary">
              avg {stats.avg_duration_ms.toFixed(0)}ms response
            </span>
          </div>
          <HourlyChart data={stats.hourly} />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 mt-4 md:mt-6">
        {/* Top pages */}
        <Card>
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <Globe className="h-5 w-5 text-primary" />
              <h3 className="text-lg font-semibold">Top Pages</h3>
            </div>
            <RankedList items={stats.top_paths} labelKey="path" countKey="count" />
          </CardContent>
        </Card>

        {/* Top visitors */}
        <Card>
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <Users className="h-5 w-5 text-primary" />
              <h3 className="text-lg font-semibold">Top Visitors</h3>
            </div>
            <RankedList items={stats.top_ips} labelKey="ip" countKey="count" />
          </CardContent>
        </Card>

        {/* User agents */}
        <Card>
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <Monitor className="h-5 w-5 text-primary" />
              <h3 className="text-lg font-semibold">User Agents</h3>
            </div>
            <RankedList
              items={stats.top_agents.map(a => ({ agent: shortenAgent(a.agent), count: a.count }))}
              labelKey="agent"
              countKey="count"
            />
          </CardContent>
        </Card>

        {/* Status codes */}
        <Card>
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <BarChart3 className="h-5 w-5 text-primary" />
              <h3 className="text-lg font-semibold">Status Codes</h3>
            </div>
            <RankedList
              items={stats.status_codes.map(s => ({ code: String(s.code), count: s.count }))}
              labelKey="code"
              countKey="count"
            />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
