import type React from 'react';

export enum ButtonVariant {
  Primary = 'primary',
  Outline = 'outline',
  Ghost = 'ghost',
}

export enum ButtonSize {
  Default = 'default',
  Sm = 'sm',
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const baseClasses =
  'inline-flex cursor-pointer items-center justify-center rounded-lg font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60';

const variantClasses: Record<ButtonVariant, string> = {
  [ButtonVariant.Primary]: 'border-0 bg-primary text-on-primary',
  [ButtonVariant.Outline]: 'border border-outline bg-transparent text-on-background',
  [ButtonVariant.Ghost]: 'border-0 bg-transparent text-on-background',
};

const sizeClasses: Record<ButtonSize, string> = {
  [ButtonSize.Default]: 'px-4 py-2 text-sm',
  [ButtonSize.Sm]: 'px-3 py-1.5 text-xs',
};

const Button = ({
  variant = ButtonVariant.Outline,
  size = ButtonSize.Default,
  className,
  children,
  type = 'button',
  ...props
}: ButtonProps): React.ReactElement => (
  <button
    type={type}
    className={`${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${className ?? ''}`}
    {...props}
  >
    {children}
  </button>
);

export default Button;
