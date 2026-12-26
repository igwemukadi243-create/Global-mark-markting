import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Home,
  LayoutDashboard,
  MessageSquare,
  MoreHorizontal,
  Package,
  PlusCircle,
  User,
  WifiOff,
} from 'lucide-react';
import { CONFIG } from '../config';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import type { AppView } from '../types';
import { BrandMark } from './BrandMark';
import { GM_EASE, GM_SPRING, PageTransition } from './motion/MotionPrimitives';

interface AppShellProps {
  currentView: AppView;
  isAdmin: boolean;
  unreadChatCount?: number;
  onNavigate: (view: AppView) => void;
  children: React.ReactNode;
}

interface NavItem {
  view: AppView;
  label: string;
  Icon: React.ElementType;
  badge?: number;
}

export const AppShell: React.FC<AppShellProps> = ({
  currentView,
  isAdmin,
  unreadChatCount = 0,
  onNavigate,
  children,
}) => {
  const isOnline = useOnlineStatus();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement | null>(null);

  const isChatView = currentView === 'chat';

  const navItems: NavItem[] = [
    ...(isAdmin
      ? [
          {
            view: 'admin' as AppView,
            label: 'Admin',
            Icon: LayoutDashboard,
            badge: unreadChatCount,
          },
        ]
      : []),
    { view: 'app', label: 'Accueil', Icon: Home },
    { view: 'commande', label: 'Commander', Icon: PlusCircle },
    { view: 'commandes', label: 'Commandes', Icon: Package },
    { view: 'chat', label: 'Chat', Icon: MessageSquare, badge: isAdmin ? 0 : unreadChatCount },
    { view: 'profil', label: 'Profil', Icon: User },
  ];

  // Mobile bottom bar: max 5 clean slots. When admin has 6 items, group extras under "Plus" so NOTHING is ever cut off.
  const mobilePrimary: NavItem[] = isAdmin ? navItems.slice(0, 4) : navItems;
  const mobileOverflow: NavItem[] = isAdmin ? navItems.slice(4) : [];
  const overflowActive = mobileOverflow.some((item) => item.view === currentView);

  useEffect(() => {
    if (!moreOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [moreOpen]);

  return (
    <div
      className={`bg-[#0B0B0F] text-[#F4F4F5] flex flex-col ${
        isChatView ? 'h-[100dvh] md:min-h-screen md:h-auto overflow-hidden md:overflow-visible' : 'min-h-screen pb-[calc(68px+env(safe-area-inset-bottom))] md:pb-0'
      }`}
    >
      {/* Modernized Top Header */}
      <header className="sticky top-0 z-40 shrink-0 bg-[#0B0B0F]/92 backdrop-blur-md border-b border-[#24242F]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 sm:gap-4">
          <BrandMark variant="header" onClick={() => onNavigate(isAdmin ? 'admin' : 'app')} />

          <nav
            aria-label="Navigation espace client"
            className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-[#121218] border border-[#24242F]"
          >
            {navItems.map(({ view, label, badge }) => {
              const active = currentView === view;
              return (
                <button
                  key={view}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onNavigate(view)}
                  className={`relative inline-flex items-center gap-1.5 px-2.5 lg:px-3.5 py-1.5 rounded-lg text-[13px] lg:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-[#F4F4F5]'
                      : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#191922]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="clientNavPill"
                      transition={GM_SPRING}
                      className="absolute inset-0 rounded-lg bg-[#22222F] -z-0"
                    />
                  )}
                  <span className="relative z-10">{label}</span>
                  {badge && badge > 0 ? (
                    <span
                      key={badge}
                      className="relative z-10 font-mono text-[10px] font-semibold bg-violet-600 text-white px-1.5 py-0.5 rounded-full tabular-nums leading-none animate-badge-pop"
                    >
                      {badge > 9 ? '9+' : badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0 px-3 py-1.5 rounded-lg hover:bg-[#121218] cursor-pointer"
          >
            Site public
          </button>
        </div>
      </header>

      {!isOnline && (
        <div
          role="status"
          className="shrink-0 bg-amber-950/50 border-b border-amber-700/40 text-amber-200 text-xs py-2 px-4 flex items-center justify-center gap-2 text-center"
        >
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>Hors ligne — vos messages et commandes seront synchronisés au retour du réseau.</span>
        </div>
      )}

      <main
        className={`flex-1 w-full max-w-6xl mx-auto min-h-0 ${
          isChatView
            ? 'px-0 py-0 pb-[calc(64px+env(safe-area-inset-bottom))] md:px-6 lg:px-8 md:py-8 md:pb-8 flex flex-col'
            : 'px-4 sm:px-6 lg:px-8 py-7 md:py-10'
        }`}
      >
        <PageTransition
          transitionKey={currentView}
          className={isChatView ? 'flex-1 flex flex-col min-h-0' : ''}
        >
          {children}
        </PageTransition>
      </main>

      {!isChatView && (
        <footer className="hidden md:block border-t border-[#24242F] py-6 mt-auto">
          <div className="max-w-6xl mx-auto px-6 lg:px-8 flex items-center justify-between text-xs text-[#71717A]">
            <span>
              Global Mark © 2026 · {CONFIG.parentCompany} · {CONFIG.location}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('legal')}
              className="hover:text-[#D4D4D8] transition-colors cursor-pointer"
            >
              Conditions &amp; confidentialité
            </button>
          </div>
        </footer>
      )}

      {/* Modernized Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navigation mobile"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0D0D12]/96 backdrop-blur-lg border-t border-[#24242F]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="grid grid-cols-5 h-16 px-1">
          {mobilePrimary.map(({ view, label, Icon, badge }) => {
            const active = currentView === view;
            return (
              <button
                key={view}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  setMoreOpen(false);
                  onNavigate(view);
                }}
                className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer min-w-0 ${
                  active ? 'text-[#F4F4F5]' : 'text-[#71717A]'
                }`}
              >
                <span
                  className={`relative flex items-center justify-center w-11 h-7 rounded-full transition-colors ${
                    active ? 'text-[#C4B5FD]' : ''
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="clientMobilePill"
                      transition={GM_SPRING}
                      className="absolute inset-0 rounded-full bg-violet-600/20"
                    />
                  )}
                  <Icon className="relative z-10 w-[18px] h-[18px]" strokeWidth={active ? 2.1 : 1.75} />
                  {badge && badge > 0 ? (
                    <span
                      key={badge}
                      className="absolute z-10 -top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-violet-600 text-white text-[9px] font-mono flex items-center justify-center tabular-nums animate-badge-pop"
                    >
                      {badge > 9 ? '9+' : badge}
                    </span>
                  ) : null}
                </span>
                <span className="truncate max-w-full px-0.5 leading-none">{label}</span>
              </button>
            );
          })}

          {mobileOverflow.length > 0 && (
            <div ref={moreRef} className="relative flex items-center justify-center">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((prev) => !prev)}
                className={`w-full h-full flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
                  overflowActive || moreOpen ? 'text-[#F4F4F5]' : 'text-[#71717A]'
                }`}
              >
                <span
                  className={`flex items-center justify-center w-11 h-7 rounded-full transition-colors ${
                    overflowActive || moreOpen ? 'bg-violet-600/20 text-[#C4B5FD]' : ''
                  }`}
                >
                  <MoreHorizontal className="w-[18px] h-[18px]" />
                </span>
                <span className="leading-none">Plus</span>
              </button>

              <AnimatePresence>
                {moreOpen && (
                  <motion.div
                    role="menu"
                    initial={{ opacity: 0, scale: 0.96, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: 6 }}
                    transition={{ duration: 0.16, ease: GM_EASE }}
                    className="absolute bottom-full right-2 mb-2.5 w-48 rounded-xl bg-[#16161F] border border-[#2C2C3B] shadow-[0_18px_48px_-12px_rgba(0,0,0,0.8)] p-1.5"
                  >
                    {mobileOverflow.map(({ view, label, Icon }) => {
                      const active = currentView === view;
                      return (
                        <button
                          key={view}
                          role="menuitem"
                          type="button"
                          onClick={() => {
                            setMoreOpen(false);
                            onNavigate(view);
                          }}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-violet-600/20 text-white'
                              : 'text-[#D4D4D8] hover:bg-[#222230] hover:text-white'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      </nav>
    </div>
  );
};
