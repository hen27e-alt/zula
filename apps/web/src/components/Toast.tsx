import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { CheckCircle, XCircle, Info, X } from 'lucide-react';

type ToastType = 'success' | 'error' | 'info';
interface Toast { id: number; type: ToastType; message: string; }
type ToastFn = (message: string, type?: ToastType) => void;

const ToastCtx = createContext<ToastFn>(() => {});

let _counter = 0;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const show = useCallback((message: string, type: ToastType = 'info') => {
    const id = ++_counter;
    setToasts(p => [...p, { id, type, message }]);
    timers.current.set(id, setTimeout(() => {
      setToasts(p => p.filter(t => t.id !== id));
      timers.current.delete(id);
    }, 3800));
  }, []);

  useEffect(() => () => timers.current.forEach(t => clearTimeout(t)), []);

  const dismiss = (id: number) => {
    setToasts(p => p.filter(t => t.id !== id));
    const t = timers.current.get(id);
    if (t) { clearTimeout(t); timers.current.delete(id); }
  };

  const icon = { success: <CheckCircle size={16} />, error: <XCircle size={16} />, info: <Info size={16} /> };

  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div className="toast-container">
        {toasts.map(t => (
          <div key={t.id} className={`toast toast-${t.type}`}>
            {icon[t.type]}
            <span style={{ flex: 1 }}>{t.message}</span>
            <button className="btn-icon" style={{ padding: '2px', border: 'none', background: 'none' }}
              onClick={() => dismiss(t.id)}>
              <X size={13} />
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() { return useContext(ToastCtx); }
