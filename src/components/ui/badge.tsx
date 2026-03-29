import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground hover:bg-primary/80",
        secondary: "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        destructive: "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80",
        outline: "text-foreground",
        success: "border-transparent bg-primary/10 text-primary",
        warning: "border-transparent bg-accent/10 text-accent",
        info: "border-transparent bg-secondary/10 text-secondary",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

// Status Badge for machine status
type MachineStatus = "available" | "in_use" | "offline" | "error";

interface StatusBadgeProps {
  status: MachineStatus;
  className?: string;
}

function StatusBadge({ status, className }: StatusBadgeProps) {
  const statusConfig: Record<MachineStatus, { label: string; variant: "success" | "warning" | "destructive" | "outline" }> = {
    available: { label: "Available", variant: "success" },
    in_use: { label: "In Use", variant: "warning" },
    offline: { label: "Offline", variant: "outline" },
    error: { label: "Error", variant: "destructive" },
  };

  const config = statusConfig[status];

  return (
    <Badge variant={config.variant} className={className}>
      <span className={cn(
        "mr-1.5 h-1.5 w-1.5 rounded-full",
        status === "available" && "bg-primary",
        status === "in_use" && "bg-accent",
        status === "offline" && "bg-muted-foreground",
        status === "error" && "bg-destructive"
      )} />
      {config.label}
    </Badge>
  );
}

// Material Badge for deposit types
type MaterialType = "plastic" | "metal";

interface MaterialBadgeProps {
  material: MaterialType;
  className?: string;
}

function MaterialBadge({ material, className }: MaterialBadgeProps) {
  return (
    <Badge 
      variant={material === "plastic" ? "success" : "info"} 
      className={className}
    >
      {material === "plastic" ? "🧴 Plastic" : "🥫 Metal"}
    </Badge>
  );
}

export { Badge, badgeVariants, StatusBadge, MaterialBadge };
