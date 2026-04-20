import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Zap, Mail, Lock, User, ArrowRight, ChevronLeft } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { supabase } from '../supabaseClient';
import { User as UserType } from '../types';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface AuthGatewayProps {
  onAuthSuccess: (user: any) => void;
}

type AuthMode = 'signin' | 'signup';

export default function AuthGateway({ onAuthSuccess }: AuthGatewayProps) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');
    setIsLoading(true);

    try {
      if (mode === 'signup') {
        if (!name || !email || !password) {
          throw new Error('Please fill in all fields');
        }
        
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: name,
            },
          },
        });

        if (signUpError) throw signUpError;
        
        // UX Improvement: Redirect to sign in with success message and pre-filled email
        setSuccessMessage('Your account has been created. Please check your email and verify your address before logging in.');
        setMode('signin');
        setPassword('');
        setName('');
        
      } else {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (signInError) throw signInError;

        if (data.user && data.session) {
          const userData = { 
            email: data.user.email!, 
            name: data.user.user_metadata?.full_name || email.split('@')[0],
            profilePicture: data.user.user_metadata?.avatar_url
          };
          localStorage.setItem('velo_session', JSON.stringify(userData));
          onAuthSuccess(userData);
        } else if (data.user && !data.session) {
          setError('Please confirm your email address before signing in.');
        }
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred during authentication');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    setError('');
    try {
      // Use the App URL for redirect (handled by Vite public folder)
      const redirectTo = `${window.location.origin}/auth-callback.html`;
      
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          skipBrowserRedirect: true,
        },
      });

      if (error) throw error;

      if (data?.url) {
        // Open the auth URL in a popup
        const authWindow = window.open(
          data.url, 
          'VeloGoogleAuth', 
          'width=600,height=700,status=no,location=no,toolbar=no,menubar=no'
        );

        if (!authWindow) {
          throw new Error('Popup blocked. Please allow popups for this site.');
        }

        // Poll for session change as a backup to the message listener
        const checkSession = setInterval(async () => {
          const { data: { session } } = await supabase.auth.getSession();
          if (session) {
            clearInterval(checkSession);
            setIsLoading(false);
            // The global state change will be picked up by App.tsx
            // If we need to trigger the local success handler:
            onAuthSuccess({
              email: session.user.email!,
              name: session.user.user_metadata?.full_name || session.user.email!.split('@')[0],
              profilePicture: session.user.user_metadata?.avatar_url
            });
          }
          if (authWindow.closed) {
            clearInterval(checkSession);
            setIsLoading(false);
          }
        }, 1000);
      }
    } catch (err: any) {
      console.error('Google Sign-In Error:', err);
      setError(err.message || 'Failed to sign in with Google');
      setIsLoading(false);
    }
  };

  const toggleMode = () => {
    setMode(mode === 'signin' ? 'signup' : 'signin');
    setError('');
    setSuccessMessage('');
  };

  return (
    <div className="min-h-screen bg-velo-black text-white flex flex-col px-6 pt-20 pb-10">
      <div className="flex-1 flex flex-col">
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3 mb-12"
        >
          <div className="h-12 w-12 rounded-2xl bg-velo-accent flex items-center justify-center shadow-lg shadow-velo-accent/20">
            <Zap className="w-7 h-7 text-velo-black" />
          </div>
          <div>
            <h1 className="text-2xl font-display font-extrabold tracking-tight uppercase">Velo Study</h1>
            <p className="text-[10px] font-bold text-velo-accent uppercase tracking-[0.2em]">Commuter Edition</p>
          </div>
        </motion.div>

        <AnimatePresence mode="wait">
          <motion.div
            key={mode}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3 }}
            className="flex-1 flex flex-col"
          >
            <div className="mb-10">
              <h2 className="text-4xl font-display font-bold leading-tight">
                {mode === 'signin' ? 'Welcome\nBack' : 'Create\nAccount'}
              </h2>
              <p className="text-white/40 mt-4 font-medium">
                {mode === 'signin' 
                  ? 'Sign in to continue your commute learning journey.' 
                  : 'Join thousands of commuters optimizing their study time.'}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div className="relative">
                  <User className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-white/20" />
                  <input 
                    type="text"
                    placeholder="Full Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full h-16 bg-velo-muted border border-white/10 rounded-2xl pl-14 pr-6 focus:outline-none focus:border-velo-accent transition-colors"
                  />
                </div>
              )}
              <div className="relative">
                <Mail className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-white/20" />
                <input 
                  type="email"
                  placeholder="Email Address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-16 bg-velo-muted border border-white/10 rounded-2xl pl-14 pr-6 focus:outline-none focus:border-velo-accent transition-colors"
                />
              </div>
              <div className="relative">
                <Lock className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-white/20" />
                <input 
                  type="password"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-16 bg-velo-muted border border-white/10 rounded-2xl pl-14 pr-6 focus:outline-none focus:border-velo-accent transition-colors"
                />
              </div>

              {error && (
                <motion.p 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-red-500 text-xs font-bold uppercase tracking-widest text-center"
                >
                  {error}
                </motion.p>
              )}

              {successMessage && (
                <motion.p 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-velo-accent text-xs font-bold uppercase tracking-widest text-center bg-velo-accent/10 p-4 rounded-xl"
                >
                  {successMessage}
                </motion.p>
              )}

              <button 
                type="submit"
                disabled={isLoading}
                className="btn-primary w-full h-16 mt-4 relative overflow-hidden group"
              >
                {isLoading ? (
                  <div className="h-6 w-6 border-2 border-velo-black border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span>{mode === 'signin' ? 'Sign In' : 'Sign Up'}</span>
                    <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </button>

              <div className="relative py-4">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-white/10"></div>
                </div>
                <div className="relative flex justify-center text-[10px] uppercase font-bold tracking-widest">
                  <span className="bg-velo-black px-4 text-white/40">Or continue with</span>
                </div>
              </div>

              <button 
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isLoading}
                className="w-full h-16 bg-white hover:bg-zinc-200 text-black font-bold uppercase tracking-widest rounded-2xl transition-all flex items-center justify-center gap-3 active:scale-[0.98]"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path
                    fill="currentColor"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="currentColor"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="currentColor"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="currentColor"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                Google
              </button>
            </form>

            <div className="mt-auto pt-10 text-center">
              <button 
                onClick={toggleMode}
                className="text-white/40 hover:text-velo-accent transition-colors font-bold uppercase text-[10px] tracking-[0.2em]"
              >
                {mode === 'signin' ? "Don't have an account? Sign Up" : "Already have an account? Sign In"}
              </button>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
