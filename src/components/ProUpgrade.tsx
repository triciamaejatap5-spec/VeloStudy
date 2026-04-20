import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, Zap, X, CreditCard, Smartphone, ShieldCheck, Sparkles } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface ProUpgradeProps {
  onClose: () => void;
  onUpgrade: (plan: 'monthly' | 'yearly') => void;
}

export default function ProUpgrade({ onClose, onUpgrade }: ProUpgradeProps) {
  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'yearly'>('monthly');
  const [paymentStep, setPaymentStep] = useState<'plans' | 'payment' | 'processing' | 'success'>('plans');
  const [selectedMethod, setSelectedMethod] = useState<'gcash' | 'maya' | null>(null);

  const plans = [
    {
      id: 'monthly',
      name: 'Monthly Pro',
      price: '₱199',
      period: '/month',
      description: 'Perfect for short-term exam prep'
    },
    {
      id: 'yearly',
      name: 'Yearly Pro',
      price: '₱1,499',
      period: '/year',
      description: 'Best value for long-term students',
      savings: 'Save 37%'
    }
  ];

  const features = [
    'Unlimited Voice Notes & Storage',
    'Advanced AI Audio Summaries',
    'Full Offline Study Mode',
    'Priority Chat Tutor Support',
    'Custom Commuter Themes',
    'Ad-free Experience'
  ];

  const handlePayment = () => {
    if (!selectedMethod) return;
    setPaymentStep('processing');
    // Mock payment processing
    setTimeout(() => {
      setPaymentStep('success');
      setTimeout(() => {
        onUpgrade(selectedPlan);
      }, 2500);
    }, 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-velo-black/90 backdrop-blur-md"
    >
      <motion.div
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        className="w-full max-w-md bg-velo-muted border border-white/10 rounded-[40px] overflow-hidden shadow-2xl"
      >
        <div className="relative p-8">
          <button
            onClick={onClose}
            className="absolute top-6 right-6 p-2 text-white/40 hover:text-white transition-colors z-10"
          >
            <X className="w-6 h-6" />
          </button>

          <AnimatePresence mode="wait">
            {paymentStep === 'plans' && (
              <motion.div
                key="plans"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-8"
              >
                <div className="text-center space-y-3">
                  <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-velo-accent/20 text-velo-accent mb-2">
                    <Zap className="w-8 h-8 fill-current" />
                  </div>
                  <h2 className="text-3xl font-display font-bold text-white">Go Pro</h2>
                  <p className="text-white/40 font-medium">Unlock the full Velo Study experience</p>
                </div>

                <div className="space-y-3">
                  {plans.map((plan) => (
                    <button
                      key={plan.id}
                      onClick={() => setSelectedPlan(plan.id as any)}
                      className={cn(
                        "w-full p-6 rounded-3xl border-2 text-left transition-all relative overflow-hidden group",
                        selectedPlan === plan.id
                          ? "bg-velo-accent/10 border-velo-accent"
                          : "bg-white/5 border-white/10 hover:border-white/20"
                      )}
                    >
                      {plan.savings && (
                        <div className="absolute top-0 right-0 bg-velo-accent text-velo-black px-3 py-1 text-[10px] font-bold uppercase tracking-widest rounded-bl-xl">
                          {plan.savings}
                        </div>
                      )}
                      <div className="flex justify-between items-center">
                        <div>
                          <span className="font-bold text-lg text-white block">{plan.name}</span>
                          <p className="text-xs text-white/40 font-medium">{plan.description}</p>
                        </div>
                        <div className="text-right">
                          <div className="text-2xl font-display font-bold text-white">{plan.price}</div>
                          <div className="text-[10px] font-bold text-white/20 uppercase tracking-widest">{plan.period}</div>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>

                <div className="space-y-4">
                  <h3 className="text-[10px] font-bold text-white/20 uppercase tracking-widest ml-2">Premium Features</h3>
                  <div className="grid grid-cols-1 gap-3">
                    {features.map((feature, i) => (
                      <div key={i} className="flex items-center gap-4 text-white/80">
                        <div className="flex-shrink-0 w-6 h-6 rounded-full bg-velo-accent/20 flex items-center justify-center">
                          <Check className="w-3.5 h-3.5 text-velo-accent" />
                        </div>
                        <span className="text-sm font-medium">{feature}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  onClick={() => setPaymentStep('payment')}
                  className="btn-primary w-full h-16 text-lg shadow-velo-accent/20"
                >
                  Upgrade Now
                </button>
              </motion.div>
            )}

            {paymentStep === 'payment' && (
              <motion.div
                key="payment"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-8"
              >
                <div className="text-center space-y-3">
                  <h2 className="text-3xl font-display font-bold text-white">Payment</h2>
                  <p className="text-white/40 font-medium">Select your preferred method</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <button
                    onClick={() => setSelectedMethod('gcash')}
                    className={cn(
                      "p-8 rounded-[32px] border-2 flex flex-col items-center gap-4 transition-all active:scale-95",
                      selectedMethod === 'gcash'
                        ? "bg-blue-500/10 border-blue-500"
                        : "bg-white/5 border-white/10 hover:border-white/20"
                    )}
                  >
                    <div className="w-14 h-14 rounded-2xl bg-blue-600 flex items-center justify-center text-white font-bold text-2xl shadow-lg shadow-blue-600/20">
                      G
                    </div>
                    <span className="font-bold text-white">GCash</span>
                  </button>
                  <button
                    onClick={() => setSelectedMethod('maya')}
                    className={cn(
                      "p-8 rounded-[32px] border-2 flex flex-col items-center gap-4 transition-all active:scale-95",
                      selectedMethod === 'maya'
                        ? "bg-emerald-500/10 border-emerald-500"
                        : "bg-white/5 border-white/10 hover:border-white/20"
                    )}
                  >
                    <div className="w-14 h-14 rounded-2xl bg-emerald-600 flex items-center justify-center text-white font-bold text-2xl shadow-lg shadow-emerald-600/20">
                      M
                    </div>
                    <span className="font-bold text-white">Maya</span>
                  </button>
                </div>

                <div className="p-6 bg-white/5 rounded-3xl border border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <CreditCard className="w-6 h-6 text-white/40" />
                    <div>
                      <p className="text-[10px] font-bold text-white/20 uppercase tracking-widest">Total to pay</p>
                      <p className="text-xl font-display font-bold text-white">
                        {plans.find(p => p.id === selectedPlan)?.price}
                      </p>
                    </div>
                  </div>
                  <ShieldCheck className="w-8 h-8 text-velo-accent/40" />
                </div>

                <div className="space-y-3">
                  <button
                    onClick={handlePayment}
                    disabled={!selectedMethod}
                    className="btn-primary w-full h-16 text-lg disabled:opacity-50 disabled:grayscale"
                  >
                    Confirm Payment
                  </button>
                  
                  <button
                    onClick={() => setPaymentStep('plans')}
                    className="w-full py-2 text-white/40 hover:text-white transition-colors text-[10px] font-bold uppercase tracking-widest"
                  >
                    Back to plans
                  </button>
                </div>
              </motion.div>
            )}

            {paymentStep === 'processing' && (
              <motion.div
                key="processing"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="py-20 text-center space-y-8"
              >
                <div className="relative w-24 h-24 mx-auto">
                  <motion.div 
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
                    className="absolute inset-0 border-4 border-velo-accent/20 border-t-velo-accent rounded-full"
                  />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Smartphone className="w-10 h-10 text-velo-accent animate-pulse" />
                  </div>
                </div>
                <div className="space-y-2">
                  <h2 className="text-2xl font-display font-bold text-white">Processing...</h2>
                  <p className="text-white/40 font-medium">Connecting to secure gateway</p>
                </div>
              </motion.div>
            )}

            {paymentStep === 'success' && (
              <motion.div
                key="success"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="py-12 text-center space-y-8"
              >
                <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-velo-accent text-velo-black mb-4 shadow-2xl shadow-velo-accent/40">
                  <Check className="w-12 h-12" strokeWidth={3} />
                </div>
                <div className="space-y-2">
                  <h2 className="text-4xl font-display font-bold text-white">Welcome to Pro!</h2>
                  <p className="text-white/60 font-medium">Your premium features are now unlocked.</p>
                </div>
                <div className="flex items-center justify-center gap-3 text-velo-accent font-bold uppercase tracking-widest text-xs">
                  <Sparkles className="w-5 h-5" />
                  <span>Activating unlimited storage...</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </motion.div>
  );
}
