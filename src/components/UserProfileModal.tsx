import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, Mail, Sparkles, Edit2, ShieldCheck, 
  LogOut, LogIn, UserPlus, Camera, Image, Check
} from 'lucide-react';
import type { SupabaseAppUser as User } from '../supabase';
import { updateUserProfileNameAndPhoto, logoutUser } from '../supabase';
import { UserAvatar } from './UserAvatar';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  firebaseUser: User | null;
  customUserName: string;
  onUpdateCustomUserName: (name: string) => void;
  customUserPhoto: string;
  onUpdateCustomUserPhoto: (photoUrl: string) => void;
  onOpenAuthModal: (mode: 'login' | 'signup' | 'google') => void;
  onShowToast: (msg: string) => void;
  isPublishUnlocked: boolean;
  passRemainingText?: string;
}

const AVATAR_PRESETS = [
  { id: 'bot-1', label: 'Robo Gold', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Felix&backgroundColor=f59e0b', emoji: '🤖' },
  { id: 'bot-2', label: 'Cyber Spark', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Shadow&backgroundColor=6366f1', emoji: '⚡' },
  { id: 'ident-1', label: 'Neon Elite', url: 'https://api.dicebear.com/7.x/identicon/svg?seed=Elite&backgroundColor=10b981', emoji: '💎' },
  { id: 'ident-2', label: 'Crimson Flame', url: 'https://api.dicebear.com/7.x/identicon/svg?seed=Alpha&backgroundColor=ef4444', emoji: '🔥' },
  { id: 'bot-3', label: 'Astro Star', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Cosmo&backgroundColor=8b5cf6', emoji: '🚀' },
  { id: 'crown', label: 'Royal Crown', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=King&backgroundColor=eab308', emoji: '👑' },
];

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  isOpen,
  onClose,
  firebaseUser,
  customUserName,
  onUpdateCustomUserName,
  customUserPhoto,
  onUpdateCustomUserPhoto,
  onOpenAuthModal,
  onShowToast,
  isPublishUnlocked,
  passRemainingText,
}) => {
  const currentName = firebaseUser?.displayName || customUserName || (firebaseUser?.email ? firebaseUser.email.split('@')[0] : 'M.i User');
  const currentEmail = firebaseUser?.email || 'Guest User (Not logged in)';
  const currentPhoto = firebaseUser?.photoURL || customUserPhoto || '';

  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(currentName);
  const [photoInput, setPhotoInput] = useState(currentPhoto);
  const [isSaving, setIsSaving] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // Gallery photo selection handler
  const handleGalleryPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      onShowToast('⚠️ Please select a valid photo or image file');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const rawDataUrl = event.target?.result as string;
      if (!rawDataUrl) return;

      const img = new window.Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const size = 320;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const minDim = Math.min(img.width, img.height);
          const startX = (img.width - minDim) / 2;
          const startY = (img.height - minDim) / 2;
          ctx.drawImage(img, startX, startY, minDim, minDim, 0, 0, size, size);
          const optimizedDataUrl = canvas.toDataURL('image/jpeg', 0.85);

          onUpdateCustomUserPhoto(optimizedDataUrl);
          setPhotoInput(optimizedDataUrl);
          if (firebaseUser) {
            updateUserProfileNameAndPhoto(currentName, optimizedDataUrl).catch(() => {});
          }
          onShowToast('✓ Photo updated from gallery!');
        }
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSelectPreset = (presetUrl: string) => {
    onUpdateCustomUserPhoto(presetUrl);
    setPhotoInput(presetUrl);
    if (firebaseUser) {
      updateUserProfileNameAndPhoto(currentName, presetUrl).catch(() => {});
    }
    onShowToast('✓ Avatar preset selected!');
  };

  const handleRemovePhoto = () => {
    onUpdateCustomUserPhoto('');
    setPhotoInput('');
    if (firebaseUser) {
      updateUserProfileNameAndPhoto(currentName, '').catch(() => {});
    }
    onShowToast('✓ Photo removed. Default badge restored.');
  };

  const handleSaveProfile = async () => {
    if (!nameInput.trim()) {
      onShowToast('⚠️ Please enter a valid name');
      return;
    }
    setIsSaving(true);
    try {
      if (firebaseUser) {
        await updateUserProfileNameAndPhoto(nameInput.trim(), photoInput.trim() || undefined);
      }
      onUpdateCustomUserName(nameInput.trim());
      if (photoInput.trim()) {
        onUpdateCustomUserPhoto(photoInput.trim());
      }
      setIsEditingName(false);
      onShowToast('✓ Profile updated successfully!');
    } catch (err: any) {
      console.error(err);
      onShowToast('✓ Name saved locally!');
      onUpdateCustomUserName(nameInput.trim());
      setIsEditingName(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logoutUser();
      onUpdateCustomUserName('');
      onUpdateCustomUserPhoto('');
      setNameInput('');
      setPhotoInput('');
      onShowToast('✓ Signed out successfully');
      onClose();
    } catch (err) {
      console.error(err);
      onShowToast('Signed out locally');
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[140] flex items-center justify-center p-0 sm:p-5 overflow-y-auto">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-slate-950/85 backdrop-blur-md"
        />

        {/* Modal / Full-Screen Page on Mobile */}
        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 15 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 15 }}
          transition={{ type: 'spring', damping: 25, stiffness: 350 }}
          className="bg-[#0c0e18] border-0 sm:border border-amber-500/30 rounded-none sm:rounded-3xl w-full max-w-md shadow-[0_0_60px_rgba(245,158,11,0.2)] p-5 sm:p-6 relative z-50 text-white flex flex-col gap-4 min-h-screen sm:min-h-0 sm:my-auto overflow-hidden sm:max-h-[92vh] overflow-y-auto"
        >
          {/* Top ambient glow bar */}
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-500 via-yellow-400 via-orange-500 to-amber-600 shadow-md shadow-amber-500/50" />

          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 pb-3.5 pr-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shadow-inner">
                <Sparkles className="w-4 h-4 animate-pulse" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2">
                  <span>User Profile & Photo</span>
                  <span className="text-[9px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-extrabold border border-amber-500/40 uppercase">
                    {firebaseUser ? 'Active User' : 'Guest'}
                  </span>
                </h3>
                <p className="text-[11px] text-slate-400">Manage your avatar and account details</p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Profile Card Centerpiece */}
          <div className="relative rounded-2xl bg-gradient-to-b from-slate-900/90 to-slate-950 border border-white/10 p-4.5 flex flex-col items-center text-center shadow-xl overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-b from-amber-500/10 via-transparent to-transparent pointer-events-none" />

            {/* Avatar with click to select from gallery */}
            <div 
              onClick={() => fileInputRef.current?.click()}
              className="relative mb-3 cursor-pointer group/avatar"
              title="Select or change photo from gallery"
            >
              <UserAvatar
                photoUrl={currentPhoto}
                name={currentName}
                email={firebaseUser?.email || ''}
                size="xl"
                shape="rounded-2xl"
                className="w-20 h-20 shadow-xl shadow-amber-500/20 group-hover/avatar:scale-105 transition-all"
              />

              {/* Camera Icon Overlay on Hover/Touch */}
              <div className="absolute inset-0 rounded-2xl bg-black/40 flex items-center justify-center opacity-0 group-hover/avatar:opacity-100 transition-opacity">
                <Camera className="w-6 h-6 text-white drop-shadow-md" />
              </div>

              {/* Status Online indicator with Camera badge */}
              <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-amber-500 border-2 border-slate-950 flex items-center justify-center shadow-md">
                <Camera className="w-3.5 h-3.5 text-slate-950 font-bold" />
              </div>
            </div>

            {/* Hidden File Input for Mobile/Desktop Gallery Selection */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleGalleryPhotoUpload}
            />

            {/* User Name & Edit */}
            {isEditingName ? (
              <div className="w-full space-y-2 mt-1 z-10">
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-amber-500/60 text-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 text-center"
                  autoFocus
                />
                <div className="flex gap-2 justify-center">
                  <button
                    onClick={() => {
                      setIsEditingName(false);
                      setNameInput(currentName);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 text-[11px] font-semibold text-slate-300 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveProfile}
                    disabled={isSaving}
                    className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-black shadow-md flex items-center gap-1"
                  >
                    {isSaving ? 'Saving...' : 'Save Name ✓'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 mt-1 z-10">
                <h4 className="text-base sm:text-lg font-black text-white tracking-tight">
                  {currentName}
                </h4>
                <button
                  onClick={() => {
                    setNameInput(currentName);
                    setIsEditingName(true);
                  }}
                  className="p-1 text-slate-400 hover:text-amber-400 rounded-lg hover:bg-white/5 transition-colors"
                  title="Edit Name"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Email */}
            <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-1 z-10 font-mono">
              <Mail className="w-3.5 h-3.5 text-amber-400/80" />
              <span>{currentEmail}</span>
            </div>
          </div>

          {/* Photo Options: Gallery Upload & Presets */}
          <div className="p-3.5 bg-slate-900/80 rounded-2xl border border-amber-500/20 flex flex-col gap-3 shadow-lg">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-amber-400" />
                <span>Select Profile Picture</span>
              </span>
              {currentPhoto && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="text-[11px] text-rose-400 hover:text-rose-300 font-semibold px-2 py-0.5 rounded-lg hover:bg-rose-500/10 transition-colors"
                >
                  Reset Photo
                </button>
              )}
            </div>

            {/* Choose from Gallery Button */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-2.5 px-4 bg-gradient-to-r from-amber-500/20 via-yellow-500/15 to-amber-600/20 hover:from-amber-500/30 hover:to-amber-600/30 border border-amber-500/40 hover:border-amber-400 rounded-xl text-amber-300 hover:text-white font-bold text-xs flex items-center justify-center gap-2.5 transition-all active:scale-98 shadow-md cursor-pointer"
            >
              <Image className="w-4 h-4 text-amber-400" />
              <span>Upload from Mobile Gallery / Files</span>
            </button>

            {/* Quick Avatar Presets */}
            <div>
              <div className="text-[10px] font-bold text-slate-400 mb-2 uppercase tracking-wider">
                Or Pick an Avatar Style:
              </div>
              <div className="grid grid-cols-6 gap-2">
                {AVATAR_PRESETS.map((p) => {
                  const isSelected = currentPhoto === p.url;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectPreset(p.url)}
                      className={`relative aspect-square rounded-xl p-1 border transition-all cursor-pointer hover:scale-105 flex items-center justify-center ${
                        isSelected 
                          ? 'border-amber-400 bg-amber-500/20 ring-2 ring-amber-400/50' 
                          : 'border-slate-800 bg-slate-950 hover:border-amber-500/40'
                      }`}
                      title={p.label}
                    >
                      <img 
                        src={p.url} 
                        alt={p.label} 
                        className="w-full h-full rounded-lg object-contain"
                        referrerPolicy="no-referrer"
                      />
                      {isSelected && (
                        <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-400 flex items-center justify-center shadow">
                          <Check className="w-2.5 h-2.5 text-slate-950 stroke-[3]" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2 pt-2 border-t border-white/10">
            {(firebaseUser || customUserName) ? (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuthModal('signup');
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
                >
                  <UserPlus className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Switch / Add Account</span>
                </button>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-4 py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 text-rose-300 font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
                >
                  <LogOut className="w-3.5 h-3.5 text-rose-400" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuthModal('signup');
                  }}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/25 active:scale-98 transition-all"
                >
                  <UserPlus className="w-4 h-4 text-slate-950" />
                  <span>Sign Up / Create Profile</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuthModal('login');
                  }}
                  className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-white font-bold text-xs flex items-center justify-center gap-2 transition-all"
                >
                  <LogIn className="w-3.5 h-3.5 text-slate-400" />
                  <span>Log In to Existing Account</span>
                </button>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
