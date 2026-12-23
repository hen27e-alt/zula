import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props { children: ReactNode; fallback?: string; }
interface State { error: Error | null; }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State { return { error }; }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ZOULA]', error, info.componentStack);
  }

  reset = () => this.setState({ error: null });

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="card" style={{ margin: '2rem', textAlign: 'center', padding: '3rem' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 56, height: 56, background: 'var(--red-dim)', borderRadius: '50%', marginBottom: '1.25rem' }}>
          <AlertTriangle size={24} color="var(--red)" />
        </div>
        <h2 className="page-title" style={{ fontSize: '20px', marginBottom: '0.5rem' }}>משהו השתבש</h2>
        <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem', fontSize: '13px' }}>
          {this.props.fallback ?? this.state.error.message}
        </p>
        <button className="btn btn-secondary" onClick={this.reset}>
          <RefreshCw size={14} /> נסה שוב
        </button>
      </div>
    );
  }
}
