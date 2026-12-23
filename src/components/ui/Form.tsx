import React from 'react';

export const Field: React.FC<{ label: string; required?: boolean; hint?: string; error?: string; children: React.ReactNode; className?: string }> = ({ label, required, hint, error, children, className = '' }) => (
  <div className={className}>
    <label className="label">{label}{required && <span className="ml-0.5 text-red-500">*</span>}</label>
    {children}
    {hint && !error && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
  </div>
);

type InputProps = React.InputHTMLAttributes<HTMLInputElement>;
export const Input = React.forwardRef<HTMLInputElement, InputProps>((props, ref) => (
  <input ref={ref} {...props} className={`input ${props.className ?? ''}`} />
));
Input.displayName = 'Input';

type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement> & { options: Array<{ value: string; label: string }>; placeholder?: string };
export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(({ options, className = '', placeholder, ...props }, ref) => (
  <select ref={ref} {...props} className={`input ${className}`}>
    {placeholder !== undefined && <option value="">{placeholder}</option>}
    {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
  </select>
));
Select.displayName = 'Select';

type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;
export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>((props, ref) => (
  <textarea ref={ref} {...props} className={`input min-h-[90px] resize-y ${props.className ?? ''}`} />
));
Textarea.displayName = 'Textarea';

export const FormGrid: React.FC<{ children: React.ReactNode; cols?: 1 | 2 | 3 }> = ({ children, cols = 2 }) => (
  <div className={`grid gap-4 ${cols === 1 ? 'grid-cols-1' : cols === 3 ? 'grid-cols-1 md:grid-cols-3' : 'grid-cols-1 md:grid-cols-2'}`}>{children}</div>
);

export const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h3 className="mb-4 mt-2 border-b border-slate-100 pb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{children}</h3>
);
