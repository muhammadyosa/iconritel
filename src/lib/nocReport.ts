import {
  computeKpis, dailyBuckets, weeklyBuckets, monthlyBuckets, topCategories, trendIndicator,
  isCreatedIn, isResolvedIn, type ArchivedIncident, type HandlingEvent, type Period, type UserPerformance,
} from "./nocAnalytics";

export interface NocReportFilter { user: string; team: string }
export const nocIdentity = (id: string | null, name: string | null) => id || name?.trim().toLowerCase() || "unassigned";

export function filterNocUsers(users: UserPerformance[], filter: NocReportFilter) {
  const team = filter.team.trim().toUpperCase();
  return users.filter((u) => (filter.user === "all" || u.key === filter.user) &&
    (!team || u.teams.some((t) => t.toUpperCase().includes(team))));
}

/** Reports share the visible ranking and apply the active user/team/date scope to details. */
export function buildNocReport(incidents: ArchivedIncident[], handling: HandlingEvent[], users: UserPerformance[], period: Period, prev: Period, filter: NocReportFilter, now = new Date()) {
  const selected = filterNocUsers(users, filter);
  const team = filter.team.trim().toUpperCase();
  const userMatches = (id: string | null, name: string | null) => filter.user === "all" || nocIdentity(id, name) === filter.user;
  const handledIds = new Set(handling.filter((e) => userMatches(e.userId, e.userName) &&
    new Date(e.at) >= period.start && new Date(e.at) <= period.end).map((e) => e.ticketId));
  const scope = incidents.filter((i) => (!team || i.serpo.toUpperCase().includes(team)) &&
    (filter.user === "all" || userMatches(i.createdByUserId, i.createdByName) || userMatches(i.resolvedByUserId, i.resolvedByName) || handledIds.has(i.ticketId)));
  const recap = scope.filter((i) => isCreatedIn(i, period) || isResolvedIn(i, period) || handledIds.has(i.ticketId));
  const scopeIds = new Set(scope.map((i) => i.ticketId));
  const kpis = computeKpis(scope, period, now), prevKpis = computeKpis(scope, prev, now);
  const productivity = selected.flatMap((u) => dailyBuckets([], period, now).map((b) => {
    const at = (s: string | null) => !!s && new Date(s) >= b.start && new Date(s) <= b.end;
    return { userId: u.key, name: u.name, date: b.start,
      created: scope.filter((i) => at(i.createdAt) && nocIdentity(i.createdByUserId, i.createdByName) === u.key).length,
      handled: new Set(handling.filter((e) => at(e.at) && nocIdentity(e.userId, e.userName) === u.key && scopeIds.has(e.ticketId)).map((e) => e.ticketId)).size,
      resolved: scope.filter((i) => isResolvedIn(i, period) && at(i.resolvedAt) && nocIdentity(i.resolvedByUserId, i.resolvedByName) === u.key).length };
  }));
  return { period, filter, users: selected, incidents: recap, kpis, prevKpis, trend: trendIndicator(kpis, prevKpis),
    daily: dailyBuckets(scope, period, now), weekly: weeklyBuckets(scope, period, now), monthly: monthlyBuckets(scope, period, now),
    categories: topCategories(scope, period), productivity,
    maxCreated: Math.max(1, ...users.map((u) => u.created)), maxResolved: Math.max(1, ...users.map((u) => u.resolved)) };
}

export type NocReport = ReturnType<typeof buildNocReport>;