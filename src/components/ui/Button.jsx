import { cn } from "../../lib/utils";

export function Button({ className, variant = "primary", size = "md", ...props }) {
    const variants = {
        primary: "bg-brand text-white hover:bg-indigo-600 dark:bg-brand-soft dark:text-brand dark:hover:bg-white",
        secondary: "bg-emerald-50 text-brand hover:bg-emerald-100 dark:bg-indigo-900 dark:text-brand-soft",
        danger: "bg-rose-700 text-white hover:bg-rose-600",
        ghost: "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800",
        outline: "bg-(--surface) border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-500",
    };

    const sizes = {
        sm: "min-h-9 px-3 py-1.5 text-sm",
        md: "min-h-11 px-4 py-2",
        lg: "min-h-12 px-6 py-3 text-lg"
    };

    return (
        <button
            className={cn(
                "inline-flex items-center justify-center rounded-xl font-medium",
                "transition-colors duration-150",
                "disabled:opacity-50 disabled:pointer-events-none",
                variants[variant],
                sizes[size],
                className
            )}
            {...props}
        />
    );
}
