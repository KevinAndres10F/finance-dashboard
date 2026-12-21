import { cn } from "../../lib/utils";

export function Input({ className, ...props }) {
    return (
        <input
            className={cn(
                "flex h-11 w-full rounded-xl px-3 py-2 text-sm",
                "bg-(--surface) border border-slate-300 dark:border-slate-700",
                "text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400",
                "disabled:cursor-not-allowed disabled:opacity-50",
                className
            )}
            {...props}
        />
    );
}
