import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpRight,
  Clock,
  DollarSign,
  Download,
  Package,
  UserPlus,
  Users,
} from 'lucide-react';
import { downloadCsv } from '../../lib/csvExport';
import type { AdminPage, AdOrder, OrderStatus, UserProfile } from '../../types';
import { AnimatedBar, AnimatedCounter, GM_SPRING } from '../motion/MotionPrimitives';

interface AdminDashboardPageProps {
  orders: AdOrder[];
  clients: UserProfile[];
  onNavigatePage: (page: AdminPage, focusId?: string) => void;
}

type PeriodKey = '7d' | '30d' | '90d' | 'all';

const STATUS_COLORS: Record<OrderStatus, string> = {
  'En attente': '#F59E0B',
  'Paiement vérifié': '#38BDF8',
  'En cours': '#8B5CF6',
  Publiée: '#10B981',
  Refusée: '#F43F5E',
};

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  orders,
  clients,
  onNavigatePage,
}) => {
  const [period, setPeriod] = useState<PeriodKey>('30d');

  const cutoffMs = useMemo(() => {
    if (period === 'all') return 0;
    const days = period === '7d' ? 7 : period === '30d' ? 30 : 90;
    return Date.now() - days * 24 * 60 * 60 * 1000;
  }, [period]);

  const scopedOrders = useMemo(
    () =>
      period === 'all'
        ? orders
        : orders.filter((o) => (o.createdAt?.toMillis?.() || 0) >= cutoffMs),
    [orders, period, cutoffMs]
  );

  const scopedClients = useMemo(
    () =>
      period === 'all'
        ? clients
        : clients.filter((c) => (c.createdAt?.toMillis?.() || 0) >= cutoffMs),
    [clients, period, cutoffMs]
  );

  const stats = useMemo(() => {
    const pending = orders.filter((o) => o.status === 'En attente').length;
    const inProgress = orders.filter(
      (o) => o.status === 'Paiement vérifié' || o.status === 'En cours'
    ).length;
    const completed = orders.filter((o) => o.status === 'Publiée').length;
    const refused = orders.filter((o) => o.status === 'Refusée').length;

    const confirmedRevenue = orders
      .filter((o) => o.status !== 'En attente' && o.status !== 'Refusée')
      .reduce((sum, o) => sum + (Number(o.prix) || 0), 0);
    const pendingRevenue = orders
      .filter((o) => o.status === 'En attente')
      .reduce((sum, o) => sum + (Number(o.prix) || 0), 0);
    const periodRevenue = scopedOrders
      .filter((o) => o.status !== 'En attente' && o.status !== 'Refusée')
      .reduce((sum, o) => sum + (Number(o.prix) || 0), 0);

    const activeClients = clients.filter((c) => c.accountStatus !== 'suspended').length;
    const suspendedClients = clients.length - activeClients;
    const paidCount = orders.filter(
      (o) => o.status !== 'En attente' && o.status !== 'Refusée'
    ).length;
    const avgOrderValue = paidCount > 0 ? Math.round(confirmedRevenue / paidCount) : 0;

    return {
      totalClients: clients.length,
      newClients: scopedClients.length,
      activeClients,
      suspendedClients,
      totalOrders: orders.length,
      pending,
      inProgress,
      completed,
      refused,
      confirmedRevenue,
      pendingRevenue,
      periodRevenue,
      avgOrderValue,
    };
  }, [orders, clients, scopedOrders, scopedClients]);

  // Real time-series built strictly from actual Firestore createdAt timestamps
  const activitySeries = useMemo(() => {
    const bucketMap = new Map<
      string,
      { label: string; sortKey: number; commandes: number; revenus: number; inscrits: number }
    >();

    const useDaily = period === '7d' || period === '30d';

    const ensureBucket = (ms: number) => {
      const d = new Date(ms);
      const key = useDaily
        ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
        : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!bucketMap.has(key)) {
        const label = useDaily
          ? d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })
          : d.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' });
        const sortDate = useDaily
          ? new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
          : new Date(d.getFullYear(), d.getMonth(), 1).getTime();
        bucketMap.set(key, { label, sortKey: sortDate, commandes: 0, revenus: 0, inscrits: 0 });
      }
      return bucketMap.get(key)!;
    };

    for (const o of scopedOrders) {
      const ms = o.createdAt?.toMillis?.();
      if (!ms) continue;
      const b = ensureBucket(ms);
      b.commandes += 1;
      if (o.status !== 'En attente' && o.status !== 'Refusée') {
        b.revenus += Number(o.prix) || 0;
      }
    }

    for (const c of scopedClients) {
      const ms = c.createdAt?.toMillis?.();
      if (!ms) continue;
      const b = ensureBucket(ms);
      b.inscrits += 1;
    }

    return Array.from(bucketMap.values()).sort((a, b) => a.sortKey - b.sortKey);
  }, [scopedOrders, scopedClients, period]);

  const statusBreakdown = useMemo(
    () =>
      (['En attente', 'Paiement vérifié', 'En cours', 'Publiée', 'Refusée'] as OrderStatus[]).map(
        (status) => ({
          name: status,
          count: scopedOrders.filter((o) => o.status === status).length,
          fill: STATUS_COLORS[status],
        })
      ),
    [scopedOrders]
  );

  const paymentBreakdown = useMemo(() => {
    const methods = ['Orange Money', 'Airtel Money', 'M-Pesa'] as const;
    return methods.map((m) => {
      const matched = orders.filter(
        (o) => o.pay === m && o.status !== 'En attente' && o.status !== 'Refusée'
      );
      return {
        name: m,
        count: matched.length,
        revenue: matched.reduce((s, o) => s + (Number(o.prix) || 0), 0),
      };
    });
  }, [orders]);

  const packBreakdown = useMemo(() => {
    const packs = ['Starter', 'Business', 'Pro'] as const;
    return packs.map((p) => {
      const matched = orders.filter((o) => o.pack === p);
      const confirmed = matched
        .filter((o) => o.status !== 'En attente' && o.status !== 'Refusée')
        .reduce((s, o) => s + (Number(o.prix) || 0), 0);
      return { name: `Pack ${p}`, count: matched.length, revenue: confirmed };
    });
  }, [orders]);

  const recentClients = clients.slice(0, 6);
  const recentOrders = orders.slice(0, 6);

  const formatDate = (ms?: number) => {
    if (!ms) return 'À l’instant';
    return new Date(ms).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handleExportSummary = () => {
    downloadCsv(
      `globalmark-commandes-${new Date().toISOString().slice(0, 10)}.csv`,
      ['ID', 'Date', 'Client', 'Email', 'Pack', 'Prix USD', 'Paiement', 'Code', 'Statut'],
      orders.map((o) => [
        o.id,
        o.createdAt ? o.createdAt.toDate().toISOString() : '',
        o.userName,
        o.userEmail,
        o.pack,
        o.prix,
        o.pay,
        o.code,
        o.status,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div
          role="group"
          aria-label="Période des statistiques"
          className="inline-flex items-center p-1 rounded-xl bg-[#121218] border border-[#24242F] w-fit"
        >
          {(
            [
              { id: '7d', label: '7 jours' },
              { id: '30d', label: '30 jours' },
              { id: '90d', label: '90 jours' },
              { id: 'all', label: 'Tout' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPeriod(item.id)}
              className={`relative px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                period === item.id
                  ? 'text-[#F4F4F5]'
                  : 'text-[#71717A] hover:text-[#D4D4D8]'
              }`}
            >
              {period === item.id && (
                <motion.span
                  layoutId="dashPeriodPill"
                  transition={GM_SPRING}
                  className="absolute inset-0 rounded-lg bg-[#222232]"
                />
              )}
              <span className="relative z-10">{item.label}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleExportSummary}
          disabled={orders.length === 0}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#121218] border border-[#24242F] hover:border-violet-500/60 text-xs font-medium text-[#E4E4E7] disabled:opacity-40 transition-colors cursor-pointer w-fit"
        >
          <Download className="w-3.5 h-3.5" />
          Exporter les commandes (CSV)
        </button>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#24242F] border border-[#24242F] rounded-xl overflow-hidden">
        <div className="bg-[#121218] p-5 min-w-0">
          <div className="flex items-center justify-between gap-2 text-[#71717A]">
            <span className="text-xs truncate">Utilisateurs inscrits</span>
            <Users className="w-4 h-4 shrink-0" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#F4F4F5] tabular-nums">
            <AnimatedCounter value={stats.totalClients} formatLocale={false} />
          </p>
          <p className="mt-1 text-[11px] text-[#A1A1AA] font-mono tabular-nums">
            +{stats.newClients} sur la période · {stats.suspendedClients} suspendu
            {stats.suspendedClients > 1 ? 's' : ''}
          </p>
        </div>

        <div className="bg-[#121218] p-5 min-w-0">
          <div className="flex items-center justify-between gap-2 text-[#71717A]">
            <span className="text-xs truncate">Commandes totales</span>
            <Package className="w-4 h-4 shrink-0" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#F4F4F5] tabular-nums">
            <AnimatedCounter value={stats.totalOrders} formatLocale={false} />
          </p>
          <p className="mt-1 text-[11px] text-[#A1A1AA] font-mono tabular-nums">
            {stats.inProgress} en cours · {stats.completed} terminée
            {stats.completed > 1 ? 's' : ''}
          </p>
        </div>

        <div className="bg-[#121218] p-5 min-w-0">
          <div className="flex items-center justify-between gap-2 text-[#71717A]">
            <span className="text-xs truncate">En attente validation</span>
            <Clock className="w-4 h-4 shrink-0 text-amber-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-amber-300 tabular-nums">
            <AnimatedCounter value={stats.pending} formatLocale={false} />
          </p>
          <p className="mt-1 text-[11px] text-[#A1A1AA] font-mono tabular-nums">
            {stats.pendingRevenue}$ à vérifier · {stats.refused} refusée
            {stats.refused > 1 ? 's' : ''}
          </p>
        </div>

        <div className="bg-[#121218] p-5 min-w-0">
          <div className="flex items-center justify-between gap-2 text-[#71717A]">
            <span className="text-xs truncate">Revenus confirmés</span>
            <DollarSign className="w-4 h-4 shrink-0 text-emerald-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-emerald-300 tabular-nums">
            <AnimatedCounter value={stats.confirmedRevenue} suffix="$" formatLocale={false} />
          </p>
          <p className="mt-1 text-[11px] text-[#A1A1AA] font-mono tabular-nums">
            {stats.periodRevenue}$ période · panier moy. {stats.avgOrderValue}$
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid xl:grid-cols-12 gap-5">
        {/* Activity & Revenue Area Chart */}
        <section className="xl:col-span-8 bg-[#121218] border border-[#24242F] rounded-xl p-5 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-[#F4F4F5]">
                Activité &amp; revenus confirmés
              </h2>
              <p className="text-xs text-[#71717A] mt-0.5">
                Données réelles agrégées par {period === '7d' || period === '30d' ? 'jour' : 'mois'}
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-[#A1A1AA]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#8B5CF6]" />
                Revenus ($)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8]" />
                Commandes
              </span>
            </div>
          </div>

          {activitySeries.length === 0 ? (
            <div className="h-[260px] flex items-center justify-center text-xs text-[#71717A] border border-dashed border-[#24242F] rounded-lg">
              Aucune activité enregistrée sur cette période.
            </div>
          ) : (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={activitySeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gmRevGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#1F1F2B" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#71717A', fontSize: 11 }}
                    axisLine={{ stroke: '#24242F' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#71717A', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#16161F',
                      border: '1px solid #2C2C3B',
                      borderRadius: '10px',
                      fontSize: '12px',
                      color: '#F4F4F5',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenus"
                    name="Revenus ($)"
                    stroke="#8B5CF6"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#gmRevGrad)"
                    animationDuration={750}
                    animationEasing="ease-out"
                  />
                  <Area
                    type="monotone"
                    dataKey="commandes"
                    name="Commandes"
                    stroke="#38BDF8"
                    strokeWidth={2}
                    fillOpacity={0}
                    animationDuration={750}
                    animationEasing="ease-out"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Order Status Breakdown */}
        <section className="xl:col-span-4 bg-[#121218] border border-[#24242F] rounded-xl p-5 min-w-0">
          <div className="mb-5">
            <h2 className="font-display text-base font-semibold text-[#F4F4F5]">
              Répartition par statut
            </h2>
            <p className="text-xs text-[#71717A] mt-0.5">
              {scopedOrders.length} commande{scopedOrders.length > 1 ? 's' : ''} sur la période
            </p>
          </div>

          {scopedOrders.length === 0 ? (
            <div className="h-[260px] flex items-center justify-center text-xs text-[#71717A] border border-dashed border-[#24242F] rounded-lg">
              Aucune commande à afficher.
            </div>
          ) : (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={statusBreakdown}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                >
                  <CartesianGrid stroke="#1F1F2B" strokeDasharray="3 3" horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fill: '#71717A', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={108}
                    tick={{ fill: '#D4D4D8', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#16161F',
                      border: '1px solid #2C2C3B',
                      borderRadius: '10px',
                      fontSize: '12px',
                      color: '#F4F4F5',
                    }}
                  />
                  <Bar
                    dataKey="count"
                    name="Commandes"
                    radius={[0, 6, 6, 0]}
                    barSize={20}
                    animationDuration={750}
                    animationEasing="ease-out"
                  >
                    {statusBreakdown.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Payments & Packs Breakdown */}
      <div className="grid md:grid-cols-2 gap-5">
        <section className="bg-[#121218] border border-[#24242F] rounded-xl p-5 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#F4F4F5]">
            Paiements confirmés par opérateur
          </h2>
          <div className="divide-y divide-[#24242F]">
            {paymentBreakdown.map((item) => {
              const pct =
                stats.confirmedRevenue > 0
                  ? Math.round((item.revenue / stats.confirmedRevenue) * 100)
                  : 0;
              return (
                <div key={item.name} className="py-3 space-y-2">
                  <div className="flex items-center justify-between text-xs gap-3">
                    <span className="font-medium text-[#E4E4E7]">{item.name}</span>
                    <span className="font-mono text-[#A1A1AA] tabular-nums">
                      {item.count} cmd · <strong className="text-[#F4F4F5]">{item.revenue}$</strong>{' '}
                      ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#1C1C26] overflow-hidden">
                    <AnimatedBar percent={pct} className="h-full bg-violet-500 rounded-full" />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="bg-[#121218] border border-[#24242F] rounded-xl p-5 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#F4F4F5]">
            Performance par pack
          </h2>
          <div className="divide-y divide-[#24242F]">
            {packBreakdown.map((item) => {
              const pct =
                stats.confirmedRevenue > 0
                  ? Math.round((item.revenue / stats.confirmedRevenue) * 100)
                  : 0;
              return (
                <div key={item.name} className="py-3 space-y-2">
                  <div className="flex items-center justify-between text-xs gap-3">
                    <span className="font-medium text-[#E4E4E7]">{item.name}</span>
                    <span className="font-mono text-[#A1A1AA] tabular-nums">
                      {item.count} cmd · <strong className="text-[#F4F4F5]">{item.revenue}$</strong>{' '}
                      ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#1C1C26] overflow-hidden">
                    <AnimatedBar percent={pct} className="h-full bg-emerald-500 rounded-full" />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Latest Signups & Latest Orders */}
      <div className="grid xl:grid-cols-2 gap-5">
        <section className="bg-[#121218] border border-[#24242F] rounded-xl overflow-hidden min-w-0">
          <div className="px-5 py-4 border-b border-[#24242F] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <UserPlus className="w-4 h-4 text-[#A78BFA] shrink-0" />
              <h2 className="font-display text-base font-semibold text-[#F4F4F5] truncate">
                Dernières inscriptions
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigatePage('clients')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#A78BFA] hover:text-white transition-colors shrink-0 cursor-pointer"
            >
              Tout voir
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentClients.length === 0 ? (
            <p className="p-8 text-center text-xs text-[#71717A]">
              Aucun utilisateur inscrit pour le moment.
            </p>
          ) : (
            <div className="divide-y divide-[#24242F]">
              {recentClients.map((client, idx) => (
                <button
                  key={client.uid}
                  type="button"
                  onClick={() => onNavigatePage('clients', client.uid)}
                  style={{ animationDelay: `${idx * 35}ms` }}
                  className="animate-row-in w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#181822] transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#F4F4F5] truncate">
                      {client.name}
                      {client.accountStatus === 'suspended' && (
                        <span className="ml-2 text-[10px] font-mono text-rose-300">Suspendu</span>
                      )}
                    </p>
                    <p className="text-xs text-[#71717A] truncate mt-0.5">
                      {client.biz ? `${client.biz} · ` : ''}
                      {client.email}
                    </p>
                  </div>
                  <span className="text-[11px] font-mono text-[#71717A] shrink-0 tabular-nums">
                    {formatDate(client.createdAt?.toMillis?.())}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="bg-[#121218] border border-[#24242F] rounded-xl overflow-hidden min-w-0">
          <div className="px-5 py-4 border-b border-[#24242F] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Package className="w-4 h-4 text-[#A78BFA] shrink-0" />
              <h2 className="font-display text-base font-semibold text-[#F4F4F5] truncate">
                Dernières commandes
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigatePage('orders')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#A78BFA] hover:text-white transition-colors shrink-0 cursor-pointer"
            >
              Gérer
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentOrders.length === 0 ? (
            <p className="p-8 text-center text-xs text-[#71717A]">
              Aucune commande reçue pour le moment.
            </p>
          ) : (
            <div className="divide-y divide-[#24242F]">
              {recentOrders.map((order, idx) => (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => onNavigatePage('orders', order.id)}
                  style={{ animationDelay: `${idx * 35}ms` }}
                  className="animate-row-in w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#181822] transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#F4F4F5] truncate">
                      <span className="font-mono text-xs text-[#A78BFA] mr-2">{order.id}</span>
                      {order.userName} · {order.pack}
                    </p>
                    <p className="text-xs text-[#71717A] truncate mt-0.5">
                      {order.biz} · {order.pay} · {formatDate(order.createdAt?.toMillis?.())}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-sm font-semibold text-[#F4F4F5] tabular-nums">
                      {order.prix}$
                    </p>
                    <p
                      className="text-[11px] font-medium"
                      style={{ color: STATUS_COLORS[order.status] }}
                    >
                      {order.status}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
