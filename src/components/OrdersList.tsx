import React, { useEffect, useState } from 'react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { BarChart3, Check, ExternalLink, MessageSquare, Package, Plus, XCircle } from 'lucide-react';
import { CONFIG } from '../config';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { AdOrder, AppView, CampaignReport, UserProfile } from '../types';
import { AnimatedCounter } from './motion/MotionPrimitives';

interface OrdersListProps {
  profile: UserProfile;
  onNavigate: (view: AppView) => void;
}

export const OrdersList: React.FC<OrdersListProps> = ({ profile, onNavigate }) => {
  const [orders, setOrders] = useState<AdOrder[]>([]);
  const [reports, setReports] = useState<CampaignReport[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, 'orders'),
      where('userId', '==', profile.uid),
      limit(50)
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as AdOrder);
        list.sort((a, b) => {
          const ta = a.createdAt?.toMillis?.() || 0;
          const tb = b.createdAt?.toMillis?.() || 0;
          return tb - ta;
        });
        setOrders(list);
        setLoading(false);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'orders');
      }
    );

    const qReports = query(
      collection(db, 'reports'),
      where('userId', '==', profile.uid),
      limit(50)
    );
    const unsubReports = onSnapshot(
      qReports,
      (snap) => {
        setReports(snap.docs.map((d) => d.data() as CampaignReport));
      },
      () => {
        // Ignore transient permission errors
      }
    );

    return () => {
      unsubscribe();
      unsubReports();
    };
  }, [profile.uid]);

  const formatDate = (order: AdOrder) => {
    if (!order.createdAt) return 'À l’instant';
    return order.createdAt.toDate().toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const statusTone = (status: AdOrder['status']) => {
    if (status === 'Publiée') return 'text-emerald-300';
    if (status === 'En cours') return 'text-[#A78BFA]';
    if (status === 'Paiement vérifié') return 'text-sky-300';
    if (status === 'Refusée') return 'text-rose-300';
    return 'text-amber-300';
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#24242F]">
        <div className="min-w-0">
          <h1 className="font-display text-2xl lg:text-3xl font-bold tracking-[-0.02em] text-[#F4F4F5]">
            Mes commandes
          </h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Suivez l’avancement de vos campagnes publicitaires en temps réel.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('commande')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nouvelle commande
        </button>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-40 border border-[#24242F] rounded-xl gm-skeleton"
            />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-[#121218] border border-[#24242F] rounded-xl p-10 sm:p-12 text-center space-y-4">
          <Package className="w-7 h-7 text-[#71717A] mx-auto" strokeWidth={1.6} />
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F4F4F5]">
              Aucune commande pour le moment
            </h2>
            <p className="mt-1 text-sm text-[#A1A1AA]">
              Choisissez un pack ou envoyez directement votre brief dans le chat privé.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('app')}
              className="px-5 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Choisir un pack
            </button>
            <button
              type="button"
              onClick={() => onNavigate('chat')}
              className="px-5 py-2.5 rounded-lg bg-[#181820] border border-[#2A2A36] hover:border-violet-500/60 text-[#F4F4F5] text-sm font-medium transition-colors cursor-pointer"
            >
              Ouvrir le chat
            </button>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-[#24242F] border-y border-[#24242F]">
          {orders.map((order, idx) => {
            const stageIndex = Math.max(0, CONFIG.orderStages.indexOf(order.status));
            return (
              <article
                key={order.id}
                className="py-7 space-y-5 animate-row-in"
                style={{ animationDelay: `${Math.min(idx * 45, 240)}ms` }}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-display text-lg font-semibold text-[#F4F4F5] break-words">
                      <span className="font-mono text-sm text-[#A78BFA] tabular-nums mr-2">
                        {order.id}
                      </span>
                      {order.pack} · <span className="tabular-nums">{order.prix}$</span>
                    </h2>
                    <p className="mt-1 text-xs text-[#71717A] leading-relaxed">
                      {formatDate(order)} · {order.nets.join(', ')} · {order.pay}
                    </p>
                  </div>
                  <span
                    key={order.status}
                    className={`text-xs font-semibold shrink-0 animate-badge-pop ${statusTone(order.status)}`}
                  >
                    {order.status}
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 gap-2.5 text-sm">
                  <p className="text-[#E4E4E7] break-words">
                    <span className="font-semibold text-[#F4F4F5]">{order.biz}</span> —{' '}
                    {order.prod}
                    {order.productPrice ? ` · ${order.productPrice}` : ''}
                  </p>
                  <p className="text-xs text-[#A1A1AA] sm:text-right break-words">
                    Cible : {order.city} · {order.obj} · Code{' '}
                    <span className="font-mono text-[#D4D4D8]">{order.code}</span>
                  </p>
                </div>

                {/* Responsive milestone stepper rail or Refusée notice */}
                {order.status === 'Refusée' ? (
                  <div className="flex items-start gap-2.5 px-4 py-3 rounded-lg bg-rose-950/35 border border-rose-800/45 text-xs text-rose-200">
                    <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                    <p className="leading-relaxed">
                      Cette commande a été refusée. Consultez la note de l’équipe ci-dessous ou contactez-nous dans le chat pour corriger le code de paiement.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                    {CONFIG.orderStages.map((stage, idx) => {
                      const done = idx <= stageIndex;
                      return (
                        <div key={stage} className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-mono shrink-0 border transition-colors ${
                              done
                                ? 'bg-violet-600 border-violet-500 text-white'
                                : 'bg-[#121218] border-[#2A2A36] text-[#71717A]'
                            }`}
                          >
                            {done ? <Check className="w-3.5 h-3.5" strokeWidth={2.5} /> : idx + 1}
                          </span>
                          <span
                            className={`text-xs leading-tight truncate ${
                              done ? 'text-[#F4F4F5] font-medium' : 'text-[#71717A]'
                            }`}
                          >
                            {stage}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {reports
                  .filter((r) => r.orderId === order.id)
                  .map((report) => (
                    <div
                      key={report.id}
                      className="bg-[#121218] border border-violet-500/25 rounded-lg p-4 space-y-3"
                    >
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#C4B5FD]">
                        <BarChart3 className="w-4 h-4 shrink-0" />
                        <span>{report.title}</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                        <div className="bg-[#0B0B0F] border border-[#24242F] rounded-md p-2.5">
                          <p className="text-[10px] text-[#71717A]">Vues</p>
                          <p className="font-mono font-semibold text-[#F4F4F5] tabular-nums">
                            <AnimatedCounter value={report.impressions} />
                          </p>
                        </div>
                        <div className="bg-[#0B0B0F] border border-[#24242F] rounded-md p-2.5">
                          <p className="text-[10px] text-[#71717A]">Clics</p>
                          <p className="font-mono font-semibold text-[#F4F4F5] tabular-nums">
                            <AnimatedCounter value={report.clicks} />
                          </p>
                        </div>
                        <div className="bg-[#0B0B0F] border border-[#24242F] rounded-md p-2.5">
                          <p className="text-[10px] text-[#71717A]">Leads / messages</p>
                          <p className="font-mono font-semibold text-emerald-300 tabular-nums">
                            <AnimatedCounter value={report.leads} />
                          </p>
                        </div>
                        <div className="bg-[#0B0B0F] border border-[#24242F] rounded-md p-2.5">
                          <p className="text-[10px] text-[#71717A]">Budget</p>
                          <p className="font-mono font-semibold text-[#F4F4F5] tabular-nums">
                            <AnimatedCounter value={report.spendUsd} suffix="$" formatLocale={false} />
                          </p>
                        </div>
                      </div>
                      {report.summary && (
                        <p className="text-xs text-[#A1A1AA] leading-relaxed break-words">
                          {report.summary}
                        </p>
                      )}
                      {report.reportUrl && (
                        <a
                          href={report.reportUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs text-[#A78BFA] hover:text-white underline"
                        >
                          Consulter le rapport complet
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        </a>
                      )}
                    </div>
                  ))}

                {(order.adminNote || order.adLink) && (
                  <div className="bg-[#121218] border border-[#24242F] rounded-lg px-4 py-3 space-y-1.5 text-xs">
                    {order.adminNote && (
                      <p className="text-[#D4D4D8] leading-relaxed break-words">
                        <span className="font-semibold text-[#F4F4F5]">Note de l’équipe : </span>
                        {order.adminNote}
                      </p>
                    )}
                    {order.adLink && (
                      <a
                        href={order.adLink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-[#A78BFA] hover:text-white underline break-all"
                      >
                        Voir le lien de la campagne / visuel
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    )}
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => onNavigate('chat')}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#181820] border border-[#24242F] hover:border-violet-500/60 text-[#F4F4F5] text-xs font-medium transition-colors cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Discuter de cette commande
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
