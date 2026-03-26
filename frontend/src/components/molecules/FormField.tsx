'use client';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import type { UseFormRegisterReturn } from 'react-hook-form';

interface FormFieldProps {
  label: string;
  error?: string;
  required?: boolean;
  registration: UseFormRegisterReturn;
  type?: string;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}

export function FormField({
  label, error, required, registration, type = 'text', placeholder, className, disabled,
}: FormFieldProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={registration.name}>
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      <Input id={registration.name} type={type} placeholder={placeholder} disabled={disabled} aria-invalid={!!error} {...registration} />
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
