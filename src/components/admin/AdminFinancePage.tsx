import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, TrendingUp } from 'lucide-react';
import { downloadCsv } from '../../lib/csvExport';
import type { AdOrder, Refund } from '../../types';
import { AnimatedCounter } from '../motion/MotionPrimitives';

interface AdminFinancePageProps {
  orders: AdOrder[];
  refunds: Refund[];
}

export const AdminFinancePage: React.FC<AdminFinancePageProps> = ({ orders, refunds }) => {
  const stats = useMemo(() => {
    const confirmedOrders = orders.filter(
      (o) => o.status !== 'En attente' && o.status !== 'Refusée'
    );
    const pendingOrders = orders.filter((o) => o.status === 'En attente');
    const processedRefunds = refunds.filter((r) => r.status === 'processed');
    const pendingRefunds = refunds.filter(
      (r) => r.status === 'requested' || r.status === 'approved'
    );

    const grossConfirmed = confirmedOrders.reduce((s, o) => s + Number(o.prix || 0), 0);
    const pendingRevenue = pendingOrders.reduce((s, o) => s + Number(o.prix || 0), 0);
    const totalRefunded = processedRefunds.reduce((s, r) => s + Number(r.amountUsd || 0), 0);
    const pendingRefundAmount = pendingRefunds.reduce((s, r) => s + Number(r.amountUsd || 0), 0);
    const totalDiscounts = confirmedOrders.reduce((s, o) => s + Number(o.discountUsd || 0), 0);
    const netRevenue = Math.max(0, grossConfirmed - totalRefunded);
    const avgOrder = confirmedOrders.length > 0 ? grossConfirmed / confirmedOrders.length : 0;

    return {
      confirmedCount: confirmedOrders.length,
      grossConfirmed,
      pendingRevenue,
      totalRefunded,
      pendingRefundAmount,
      totalDiscounts,
      netRevenue,
      avgOrder,
    };
  }, [orders, refunds]);

  const monthlySeries = useMemo(() => {
    const map = new Map<string, { label: string; revenus: number; remboursements: number }>();
    const now = new Date();
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' });
      map.set(key, { label, revenus: 0, remboursements: 0 });
    }
    for (const o of orders) {
      if (o.status === 'En attente' || o.status === 'Refusée' || !o.createdAt?.toDate) continue;
      const d = o.createdAt.toDate();
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const row = map.get(key);
      if (row) row.revenus += Number(o.prix || 0);
    }
    for (const r of refunds) {
      if (r.status !== 'processed' || !r.createdAt?.toDate) continue;
      const d = r.createdAt.toDate();
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const row = map.get(key);
      if (row) row.remboursements += Number(r.amountUsd || 0);
    }
    return Array.from(map.values());
  }, [orders, refunds]);

  const operatorBreakdown = useMemo(() => {
    const map = new Map<string, { method: string; gross: number; count: number; refunded: number }>();
    for (const method of ['Orange Money', 'Airtel Money', 'M-Pesa']) {
      map.set(method, { method, gross: 0, count: 0, refunded: 0 });
    }
    for (const o of orders) {
      if (o.status === 'En attente' || o.status === 'Refusée') continue;
      const row = map.get(o.pay) || { method: o.pay, gross: 0, count: 0, refunded: 0 };
      row.gross += Number(o.prix || 0);
      row.count += 1;
      map.set(o.pay, row);
    }
    for (const r of refunds) {
      if (r.status !== 'processed') continue;
      const row = map.get(r.method) || { method: r.method, gross: 0, count: 0, refunded: 0 };
      row.refunded += Number(r.amountUsd || 0);
      map.set(r.method, row);
    }
    return Array.from(map.values());
  }, [orders, refunds]);

  const handleExportLedger = () => {
    downloadCsv(
      `globalmark-finance-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Type', 'Référence', 'Client', 'Opérateur', 'Montant $', 'Statut', 'Date'],
      [
        ...orders.map((o) => [
          'Commande',
          o.id,
          o.userName,
          o.pay,
          o.prix,
          o.status,
          o.createdAt?.toDate?.()?.toISOString().slice(0, 10) || '',
        ]),
        ...refunds.map((r) => [
          'Remboursement',
          r.id,
          r.userName,
          r.method,
          -Math.abs(r.amountUsd),
          r.status,
          r.createdAt?.toDate?.()?.toISOString().slice(0, 10) || '',
        ]),
      ]
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#8E8E9E]">
          Calculs financiers temps réel basés sur vos commandes confirmées et remboursements effectués.
        </p>
        <button
          type="button"
          onClick={handleExportLedger}
          disabled={orders.length === 0 && refunds.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#121218] border border-[#24242F] hover:border-violet-500/60 text-xs font-medium text-[#E4E4E7] disabled:opacity-40 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Exporter le grand livre (CSV)
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#24242F] border border-[#24242F] rounded-xl overflow-hidden">
        <div className="bg-[#121218] p-5">
          <p className="text-[11px] text-[#71717A]">Revenu net confirmé</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-300 tabular-nums">
            <AnimatedCounter value={Math.round(stats.netRevenue)} suffix="$" formatLocale={false} />
          </p>
          <p className="text-[11px] text-[#71717A] mt-1">
            {stats.confirmedCount} commande{stats.confirmedCount > 1 ? 's' : ''} confirmée{stats.confirmedCount > 1 ? 's' : ''}
          </p>
        </div>
        <div className="bg-[#121218] p-5">
          <p className="text-[11px] text-[#71717A]">Revenus bruts</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#F4F4F5] tabular-nums">
            <AnimatedCounter value={Math.round(stats.grossConfirmed)} suffix="$" formatLocale={false} />
          </p>
          <p className="text-[11px] text-[#71717A] mt-1">
            Panier moyen : {stats.avgOrder.toFixed(0)}$
          </p>
        </div>
        <div className="bg-[#121218] p-5">
          <p className="text-[11px] text-[#71717A]">Remboursements effectués</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-rose-300 tabular-nums">
            <AnimatedCounter value={Math.round(stats.totalRefunded)} suffix="$" formatLocale={false} />
          </p>
          <p className="text-[11px] text-[#71717A] mt-1">
            {stats.pendingRefundAmount.toFixed(0)}$ en attente
          </p>
        </div>
        <div className="bg-[#121218] p-5">
          <p className="text-[11px] text-[#71717A]">Paiements à vérifier</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-amber-300 tabular-nums">
            <AnimatedCounter value={Math.round(stats.pendingRevenue)} suffix="$" formatLocale={false} />
          </p>
          <p className="text-[11px] text-[#71717A] mt-1">
            Remises promo : {stats.totalDiscounts.toFixed(0)}$
          </p>
        </div>
      </div>

      {/* Monthly Chart */}
      <div className="bg-[#121218] border border-[#24242F] rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-[#A78BFA]" />
          <h2 className="font-display text-sm font-bold text-[#F4F4F5]">
            Revenus vs Remboursements (6 derniers mois)
          </h2>
        </div>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlySeries} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#24242F" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#8E8E9E', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#8E8E9E', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#14141C',
                  border: '1px solid #2C2C3B',
                  borderRadius: '10px',
                  fontSize: '12px',
                  color: '#F4F4F5',
                }}
              />
              <Bar
                dataKey="revenus"
                name="Revenus $"
                fill="#7C3AED"
                radius={[6, 6, 0, 0]}
                animationDuration={700}
                animationEasing="ease-out"
              />
              <Bar
                dataKey="remboursements"
                name="Remboursements $"
                fill="#F43F5E"
                radius={[6, 6, 0, 0]}
                animationDuration={700}
                animationEasing="ease-out"
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Operator Breakdown */}
      <div className="bg-[#121218] border border-[#24242F] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#24242F]">
          <h2 className="font-display text-sm font-bold text-[#F4F4F5]">
            Répartition par opérateur Mobile Money
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0E0E14] text-[#71717A] border-b border-[#24242F]">
              <tr>
                <th className="px-5 py-3 font-medium">Opérateur</th>
                <th className="px-5 py-3 font-medium">Commandes confirmées</th>
                <th className="px-5 py-3 font-medium">Encaissé ($)</th>
                <th className="px-5 py-3 font-medium">Remboursé ($)</th>
                <th className="px-5 py-3 font-medium">Net ($)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#24242F]">
              {operatorBreakdown.map((op, idx) => (
                <tr
                  key={op.method}
                  style={{ animationDelay: `${idx * 40}ms` }}
                  className="animate-row-in"
                >
                  <td className="px-5 py-3.5 font-semibold text-[#F4F4F5]">{op.method}</td>
                  <td className="px-5 py-3.5 font-mono text-[#D4D4D8] tabular-nums">{op.count}</td>
                  <td className="px-5 py-3.5 font-mono text-emerald-300 tabular-nums">{op.gross.toFixed(0)}$</td>
                  <td className="px-5 py-3.5 font-mono text-rose-300 tabular-nums">{op.refunded.toFixed(0)}$</td>
                  <td className="px-5 py-3.5 font-mono font-bold text-[#F4F4F5] tabular-nums">
                    {Math.max(0, op.gross - op.refunded).toFixed(0)}$
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
