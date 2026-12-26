import React from 'react';
import { RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'Une erreur inattendue est survenue.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed && parsed.error) {
        if (parsed.error.toLowerCase().includes('quota exceeded')) {
          readable = 'Le quota quotidien de la base de données est atteint. Réessayez demain.';
        } else if (parsed.error.toLowerCase().includes('permission')) {
          readable = 'Accès refusé pour cette action. Vérifiez que vous êtes bien connecté.';
        } else {
          readable = parsed.error;
        }
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B0B0F] text-[#F4F4F5] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#121218] border border-[#24242F] rounded-xl p-6 space-y-4">
            <h1 className="font-display text-xl font-semibold tracking-tight">
              Impossible d’afficher la page
            </h1>
            <p className="text-sm text-[#A1A1AA] leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-sm font-medium text-white transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Recharger l’application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
