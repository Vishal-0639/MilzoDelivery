import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface PasswordInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  leadingIcon?: React.ReactNode;
}

export const PasswordInput: React.FC<PasswordInputProps> = ({
  leadingIcon,
  className = '',
  ...props
}) => {
  const [showPassword, setShowPassword] = useState(false);

  const toggleVisibility = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault(); // Prevent form submission
    setShowPassword(!showPassword);
  };

  const tooltipText = showPassword ? 'Hide Password' : 'Show Password';

  return (
    <div className="relative">
      {leadingIcon && (
        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 dark:text-slate-500">
          {leadingIcon}
        </div>
      )}
      <input
        type={showPassword ? 'text' : 'password'}
        className={`w-full pr-10 ${leadingIcon ? 'pl-10' : 'pl-4'} ${className}`}
        {...props}
      />
      <button
        type="button"
        onClick={toggleVisibility}
        title={tooltipText}
        aria-label={tooltipText}
        className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-400 focus:outline-none transition-colors"
      >
        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
};
