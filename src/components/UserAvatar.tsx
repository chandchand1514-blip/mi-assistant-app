import React, { useState, useEffect } from 'react';

interface UserAvatarProps {
  photoUrl?: string | null;
  name?: string | null;
  email?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  shape?: 'rounded-lg' | 'rounded-xl' | 'rounded-2xl' | 'rounded-full';
  showBadge?: boolean;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  photoUrl,
  name,
  email,
  size = 'md',
  className = '',
  shape = 'rounded-xl',
  showBadge = false,
}) => {
  const [hasError, setHasError] = useState(false);

  // Reset error state if photoUrl changes
  useEffect(() => {
    setHasError(false);
  }, [photoUrl]);

  const cleanName = (name || (email ? email.split('@')[0] : 'Guest User')).trim();
  
  // Derive initials
  const initials = (() => {
    const parts = cleanName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2 && parts[0] && parts[1]) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return cleanName.slice(0, 2).toUpperCase() || 'MI';
  })();

  const sizeStyles = {
    xs: 'w-7 h-7 text-[10px]',
    sm: 'w-8 h-8 text-xs',
    md: 'w-9 h-9 text-xs',
    lg: 'w-12 h-12 text-sm',
    xl: 'w-20 h-20 text-2xl font-black',
  };

  const validUrl = photoUrl && photoUrl.trim() !== '' && photoUrl !== 'null' && photoUrl !== 'undefined';

  return (
    <div className={`relative shrink-0 select-none ${sizeStyles[size]} ${className}`}>
      {validUrl && !hasError ? (
        <img
          src={photoUrl!}
          alt={cleanName}
          referrerPolicy="no-referrer"
          onError={() => setHasError(true)}
          className={`w-full h-full object-cover ${shape} border border-amber-400/50 shadow-md shadow-amber-500/10 transition-transform`}
        />
      ) : (
        <div
          className={`w-full h-full ${shape} bg-gradient-to-tr from-amber-500 via-yellow-400 to-amber-600 border border-amber-400/40 flex items-center justify-center font-black text-slate-950 shadow-md shadow-amber-500/15 tracking-wider transition-transform`}
        >
          {initials}
        </div>
      )}

      {showBadge && (
        <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-slate-950 shadow-sm" />
      )}
    </div>
  );
};
