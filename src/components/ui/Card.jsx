import { cn } from "../../lib/utils";

export function Card({ className, children, ...props }) {
    return (
        <div className={cn("glass rounded-2xl p-5", props.onClick && "glass-hover", className)} {...props}>
            {children}
        </div>
    );
}
