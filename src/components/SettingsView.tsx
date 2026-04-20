import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Moon, Sun, Bell, Shield, Smartphone, ChevronRight, LogOut, Info, Camera, User as UserIcon, Loader2, Crown } from 'lucide-react';
import { AppSettings, Theme, User } from '../types';
import { supabase } from '../supabaseClient';
import { supabaseService } from '../services/supabaseService';

interface SettingsViewProps {
  user: User | null;
  onUpdateUser: (user: User) => void;
  settings: AppSettings;
  onUpdateSettings: (settings: AppSettings) => void;
  onUpgrade: () => void;
  onLogout: () => void;
}

export default function SettingsView({ user, onUpdateUser, settings, onUpdateSettings, onUpgrade, onLogout }: SettingsViewProps) {
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  const [showHelp, setShowHelp] = useState(false);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && user) {
      // Check for 24-hour limit
      if (user.lastPhotoUpdate) {
        const lastUpdate = new Date(user.lastPhotoUpdate).getTime();
        const now = new Date().getTime();
        const diffHours = (now - lastUpdate) / (1000 * 60 * 60);
        
        if (diffHours < 24) {
          alert("You can change your photo once a day only.");
          return;
        }
      }

      setIsUploading(true);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) throw new Error("No session");

        // 1. Delete old photo if exists
        if (user.profilePicture) {
          // Note: profilePicture might be a signed URL or a path. 
          // If it's a signed URL, we can't easily extract the path without storing it separately.
          // However, based on our new logic, we'll store the path in a separate metadata field if needed, 
          // or just try to delete if we can guess the path.
          // For now, let's assume we might have multiple avatars in storage and we just upload new ones.
        }

        // 2. Upload to Supabase Storage (app-files bucket)
        const path = await supabaseService.uploadFile(
          session.user.id,
          'avatars',
          'profile',
          file
        );

        // 3. Resolve to signed URL for immediate display
        const signedUrl = await supabaseService.getSignedUrl(path);

        const now = new Date().toISOString();

        // 4. Update profiles table
        const { error: profileError } = await supabase
          .from('profiles')
          .update({ 
            avatar_url: path, // Save the path in DB
            last_photo_update: now
          })
          .eq('id', session.user.id);

        if (profileError) throw profileError;

        // 5. Update Auth metadata as well for consistency
        await supabase.auth.updateUser({
          data: { avatar_url: path, last_photo_update: now }
        });

        // 6. Update local state with signed URL and storage path
        onUpdateUser({
          ...user,
          profilePicture: signedUrl || undefined,
          storagePath: path,
          lastPhotoUpdate: now
        });
      } catch (error) {
        console.error('Error updating profile photo:', error);
        alert('Failed to upload profile photo. Please try again.');
      } finally {
        setIsUploading(false);
      }
    }
  };

  const handleRemovePhoto = async () => {
    if (!user) return;
    
    setIsUploading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("No session");

      // 1. We need the path to delete from storage. 
      // Since profilePicture currently holds the signed URL, we need to fetch the path from DB first.
      const { data: profile } = await supabase
        .from('profiles')
        .select('avatar_url')
        .eq('id', session.user.id)
        .single();

      if (profile?.avatar_url) {
        await supabaseService.deleteFile(profile.avatar_url);
      }

      // 2. Nullify avatar_url in database
      const { error: dbError } = await supabase
        .from('profiles')
        .update({ avatar_url: null })
        .eq('id', session.user.id);

      if (dbError) throw dbError;

      // 3. Clear Auth metadata
      await supabase.auth.updateUser({
        data: { avatar_url: null }
      });

      // 4. Update local state
      onUpdateUser({
        ...user,
        profilePicture: undefined,
        storagePath: undefined
      });
    } catch (error) {
      console.error('Error removing profile photo:', error);
      alert('Failed to remove profile photo.');
    } finally {
      setIsUploading(false);
    }
  };

  const toggleTheme = () => {
    onUpdateSettings({
      ...settings,
      theme: settings.theme === 'dark' ? 'light' : 'dark'
    });
  };

  const toggleNudges = () => {
    onUpdateSettings({
      ...settings,
      notifications: {
        ...settings.notifications,
        studyNudges: !settings.notifications.studyNudges
      }
    });
  };

  return (
    <div className="space-y-8">
      <section className="space-y-1">
        <h3 className="text-sm font-bold text-white/60 uppercase tracking-widest">System Settings</h3>
        <p className="text-2xl font-display font-bold">Preferences</p>
      </section>

      {/* Profile Customization */}
      <section className="space-y-4">
        <h4 className="text-[10px] font-bold text-white/40 uppercase tracking-widest">Profile</h4>
        <div className="glass-card p-6 flex flex-col items-center gap-6">
          <div className="relative">
            <div className="h-24 w-24 rounded-[32px] bg-velo-accent/10 border-2 border-velo-accent/20 flex items-center justify-center overflow-hidden relative">
              {user?.profilePicture ? (
                <img src={user.profilePicture} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                <UserIcon className="w-10 h-10 text-velo-accent/40" />
              )}
              {isUploading && (
                <div className="absolute inset-0 bg-velo-black/60 flex items-center justify-center backdrop-blur-sm">
                  <Loader2 className="w-6 h-6 text-velo-accent animate-spin" />
                </div>
              )}
            </div>
            <button 
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="absolute -bottom-2 -right-2 h-10 w-10 rounded-xl bg-velo-accent text-velo-black flex items-center justify-center shadow-lg active:scale-90 transition-transform disabled:opacity-50 disabled:scale-100"
            >
              {isUploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Camera className="w-5 h-5" />}
            </button>
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handlePhotoChange} 
              accept="image/*" 
              className="hidden" 
            />
          </div>
          <div className="text-center">
            <p className="font-display font-bold text-xl">{user?.name}</p>
            <p className="text-xs text-white/40">{user?.email}</p>
          </div>
          <div className="w-full grid grid-cols-2 gap-3">
            <button 
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="btn-secondary h-14 text-[10px] font-bold uppercase tracking-widest flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving...
                </>
              ) : (
                'Change Photo'
              )}
            </button>
            <button 
              onClick={handleRemovePhoto}
              disabled={isUploading || !user?.profilePicture}
              className="btn-secondary h-14 text-[10px] font-bold uppercase tracking-widest flex items-center justify-center gap-2 disabled:opacity-50 text-red-500 border-red-500/20 hover:bg-red-500/5"
            >
              Remove
            </button>
          </div>
        </div>
      </section>

      {/* Subscription Management */}
      <section className="space-y-4">
        <h4 className="text-[10px] font-bold text-white/40 uppercase tracking-widest">Subscription</h4>
        <div className="glass-card p-5 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${user?.proStatus === 'pro' ? 'bg-velo-emerald/20 text-velo-emerald' : 'bg-velo-white/5 text-velo-white/40'}`}>
              <Crown className="w-5 h-5" />
            </div>
            <div className="text-left">
              <p className="font-bold text-sm">
                {user?.proStatus === 'pro' ? 'Velo Pro Active' : 'Velo Free Plan'}
              </p>
              <p className="text-[10px] text-white/40 font-bold uppercase tracking-tighter">
                {user?.proStatus === 'pro' 
                  ? `Expires: ${user.subscriptionExpiry ? new Date(user.subscriptionExpiry).toLocaleDateString() : 'N/A'}` 
                  : 'Unlock unlimited voice notes'}
              </p>
            </div>
          </div>
          <button 
            onClick={onUpgrade}
            className={`px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all ${user?.proStatus === 'pro' ? 'bg-white/5 text-white hover:bg-white/10' : 'bg-velo-emerald text-velo-black hover:scale-105 active:scale-95'}`}
          >
            {user?.proStatus === 'pro' ? 'Manage' : 'Upgrade'}
          </button>
        </div>
      </section>

      {/* Appearance */}
      <section className="space-y-4">
        <h4 className="text-[10px] font-bold text-white/40 uppercase tracking-widest">Appearance</h4>
        <div className="glass-card p-0 overflow-hidden">
          <button 
            onClick={toggleTheme}
            className="w-full flex items-center justify-between p-5 hover:bg-white/5 transition-colors"
          >
            <div className="flex items-center gap-4">
              <div className="h-10 w-10 rounded-xl bg-velo-accent/10 flex items-center justify-center">
                {settings.theme === 'dark' ? <Moon className="w-5 h-5 text-velo-accent" /> : <Sun className="w-5 h-5 text-velo-accent" />}
              </div>
              <div className="text-left">
                <p className="font-bold text-sm">Dark Mode</p>
                <p className="text-[10px] text-white/40 font-bold uppercase tracking-tighter">
                  {settings.theme === 'dark' ? 'Enabled for night study' : 'Disabled'}
                </p>
              </div>
            </div>
            <div className={`w-12 h-6 rounded-full p-1 transition-colors ${settings.theme === 'dark' ? 'bg-velo-accent' : 'bg-white/10'}`}>
              <motion.div 
                animate={{ x: settings.theme === 'dark' ? 24 : 0 }}
                className="w-4 h-4 rounded-full bg-white shadow-sm"
              />
            </div>
          </button>
        </div>
      </section>

      {/* Notifications */}
      <section className="space-y-4">
        <h4 className="text-[10px] font-bold text-white/40 uppercase tracking-widest">Notifications</h4>
        <div className="glass-card p-0 overflow-hidden divide-y divide-white/5">
          <button 
            onClick={toggleNudges}
            className="w-full flex items-center justify-between p-5 hover:bg-white/5 transition-colors"
          >
            <div className="flex items-center gap-4">
              <div className="h-10 w-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
                <Bell className="w-5 h-5 text-blue-500" />
              </div>
              <div className="text-left">
                <p className="font-bold text-sm">Study Nudges</p>
                <p className="text-[10px] text-white/40 font-bold uppercase tracking-tighter">Smart reminders based on commute</p>
              </div>
            </div>
            <div className={`w-12 h-6 rounded-full p-1 transition-colors ${settings.notifications.studyNudges ? 'bg-velo-accent' : 'bg-white/10'}`}>
              <motion.div 
                animate={{ x: settings.notifications.studyNudges ? 24 : 0 }}
                className="w-4 h-4 rounded-full bg-white shadow-sm"
              />
            </div>
          </button>

          <div className="w-full p-5 flex items-center justify-between hover:bg-white/5 transition-colors">
            <div className="flex items-center gap-4">
              <div className="h-10 w-10 rounded-xl bg-orange-500/10 flex items-center justify-center">
                <Smartphone className="w-5 h-5 text-orange-500" />
              </div>
              <div className="text-left">
                <p className="font-bold text-sm">Reminder Time</p>
                <p className="text-[10px] text-white/40 font-bold uppercase tracking-tighter">Daily study notification</p>
              </div>
            </div>
            <input 
              type="time" 
              value={settings.notifications.reminderTime.includes('AM') || settings.notifications.reminderTime.includes('PM') 
                ? "08:30" // Fallback for old format
                : settings.notifications.reminderTime}
              onChange={(e) => onUpdateSettings({
                ...settings,
                notifications: {
                  ...settings.notifications,
                  reminderTime: e.target.value
                }
              })}
              className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs font-bold text-velo-accent focus:outline-none focus:border-velo-accent transition-colors"
            />
          </div>
        </div>
      </section>

      {/* Offline Core */}
      <section className="space-y-4">
        <h4 className="text-[10px] font-bold text-white/40 uppercase tracking-widest">Offline Core</h4>
        <div className="glass-card p-5 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="h-10 w-10 rounded-xl bg-green-500/10 flex items-center justify-center">
              <Shield className="w-5 h-5 text-green-500" />
            </div>
            <div>
              <p className="font-bold text-sm">On-Device Processing</p>
              <p className="text-[10px] text-white/40 font-bold uppercase tracking-tighter">Always enabled for zero latency</p>
            </div>
          </div>
          <div className="h-6 px-2 rounded bg-green-500/20 text-green-500 text-[8px] font-bold flex items-center">ACTIVE</div>
        </div>
      </section>

      {/* Account */}
      <section className="space-y-4">
        <h4 className="text-[10px] font-bold text-white/40 uppercase tracking-widest">Account</h4>
        <div className="glass-card p-0 overflow-hidden divide-y divide-white/5">
          <button 
            onClick={() => setShowHelp(true)}
            className="w-full p-5 flex items-center justify-between hover:bg-white/5 transition-colors"
          >
            <div className="flex items-center gap-4">
              <div className="h-10 w-10 rounded-xl bg-white/5 flex items-center justify-center">
                <Info className="w-5 h-5 text-white/40" />
              </div>
              <p className="font-bold text-sm">Help & Support</p>
            </div>
            <ChevronRight className="w-5 h-5 text-white/20" />
          </button>
          <div className="p-4">
            <button 
              onClick={onLogout}
              className="w-full h-16 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center gap-4 text-red-500 active:scale-95 transition-all shadow-lg shadow-red-500/5"
            >
              <LogOut className="w-6 h-6" />
              <span className="font-display font-bold text-lg uppercase tracking-widest">Sign Out</span>
            </button>
          </div>
        </div>
      </section>

      {/* Help Modal */}
      <AnimatePresence>
        {showHelp && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowHelp(false)}
              className="absolute inset-0 bg-velo-black/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-sm glass-card p-8 space-y-6"
            >
              <div className="space-y-2">
                <h3 className="text-xl font-display font-bold text-white">Help & Support</h3>
                <p className="text-sm text-white/40 italic">"Your journey is our priority."</p>
              </div>
              
              <div className="space-y-4 text-sm text-white/60 leading-relaxed">
                <p>Need assistance with your commute plan or study materials? Our AI Tutor is available 24/7 to help you optimize your learning.</p>
                <div className="p-4 rounded-xl bg-white/5 border border-white/10">
                  <p className="font-bold text-white mb-1">Quick Tip</p>
                  <p className="text-xs">Use the Morning Sync to automatically generate a study plan based on your upcoming deadlines.</p>
                </div>
              </div>

              <button 
                onClick={() => setShowHelp(false)}
                className="w-full h-14 rounded-2xl bg-velo-accent text-velo-black text-xs font-bold uppercase tracking-widest"
              >
                Got it
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="text-center py-4">
        <p className="text-[10px] font-bold text-white/20 uppercase tracking-[0.3em]">Velo Study v1.2.0</p>
      </div>
    </div>
  );
}
