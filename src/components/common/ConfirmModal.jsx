import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import { AlertTriangle, Trash2, Copy, HelpCircle, X } from 'lucide-react';

const ConfirmContext = createContext(null);

const VARIANT_CONFIG = {
  danger: {
    icon: Trash2,
    iconBg: 'bg-rose-50 text-rose-600 border-rose-200/80',
    btnClass: 'bg-rose-600 hover:bg-rose-700 text-white shadow-sm shadow-rose-600/20',
    defaultTitle: 'Xác nhận xóa',
    defaultConfirmText: 'Xác nhận'
  },
  warning: {
    icon: AlertTriangle,
    iconBg: 'bg-amber-50 text-amber-600 border-amber-200/80',
    btnClass: 'bg-amber-600 hover:bg-amber-700 text-white shadow-sm shadow-amber-600/20',
    defaultTitle: 'Xác nhận thao tác',
    defaultConfirmText: 'Tiếp tục'
  },
  primary: {
    icon: Copy,
    iconBg: 'bg-sky-50 text-sky-600 border-sky-200/80',
    btnClass: 'bg-clay-600 hover:bg-clay-700 text-white shadow-sm shadow-clay-600/20',
    defaultTitle: 'Xác nhận hành động',
    defaultConfirmText: 'Đồng ý'
  },
  info: {
    icon: HelpCircle,
    iconBg: 'bg-slate-100 text-slate-700 border-slate-200',
    btnClass: 'bg-slate-900 hover:bg-slate-800 text-white shadow-sm',
    defaultTitle: 'Xác nhận',
    defaultConfirmText: 'Đồng ý'
  }
};

export const ConfirmProvider = ({ children }) => {
  const [dialog, setDialog] = useState(null);
  const resolverRef = useRef(null);

  const closeWithResult = useCallback((result) => {
    if (resolverRef.current) {
      resolverRef.current(result);
      resolverRef.current = null;
    }
    setDialog(null);
  }, []);

  const confirm = useCallback((options) => {
    // If an earlier dialog was open without resolving, resolve it as false
    if (resolverRef.current) {
      resolverRef.current(false);
      resolverRef.current = null;
    }
    const normalized = typeof options === 'string' ? { message: options } : (options || {});
    const variant = VARIANT_CONFIG[normalized.variant] ? normalized.variant : 'warning';
    const cfg = VARIANT_CONFIG[variant];

    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setDialog({
        title: normalized.title || cfg.defaultTitle,
        message: normalized.message || 'Bạn có chắc chắn muốn thực hiện thao tác này?',
        confirmText: normalized.confirmText || cfg.defaultConfirmText,
        cancelText: normalized.cancelText || 'Hủy',
        variant
      });
    });
  }, []);

  useEffect(() => {
    if (!dialog) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeWithResult(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dialog, closeWithResult]);

  const cfg = dialog ? (VARIANT_CONFIG[dialog.variant] || VARIANT_CONFIG.warning) : null;
  const Icon = cfg?.icon || AlertTriangle;

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {dialog && (
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-[2px] animate-fade-in"
          onClick={() => closeWithResult(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="wayfare-confirm-title"
        >
          <div
            className="relative w-full max-w-md bg-[#FFFDF8] rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 sm:p-6">
              <div className="flex items-start gap-3.5">
                <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${cfg.iconBg}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 id="wayfare-confirm-title" className="text-base font-bold text-slate-900 leading-snug pr-6">
                    {dialog.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                    {dialog.message}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => closeWithResult(false)}
                  className="absolute top-4 right-4 w-7 h-7 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
                  aria-label="Đóng"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="px-5 sm:px-6 py-3.5 bg-slate-50/80 border-t border-slate-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => closeWithResult(false)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                {dialog.cancelText}
              </button>
              <button
                type="button"
                onClick={() => closeWithResult(true)}
                autoFocus
                className={`px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer ${cfg.btnClass}`}
              >
                {dialog.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
};

export const useConfirm = () => {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    throw new Error('useConfirm must be used within a ConfirmProvider');
  }
  return ctx;
};

