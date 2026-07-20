import { cn } from "@/lib/utils";

export function FormatCurrency({ 
  value, 
  colored = false,
  className
}: { 
  value: number; 
  colored?: boolean;
  className?: string;
}) {
  const isPositive = value >= 0;
  const isNegative = value < 0;
  
  return (
    <span className={cn(
      "font-mono",
      colored && isPositive && "text-emerald-500",
      colored && isNegative && "text-rose-500",
      className
    )}>
      {isPositive && value !== 0 ? "+" : ""}{new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(value)}
    </span>
  );
}

export function FormatPercent({ 
  value, 
  colored = false,
  className
}: { 
  value: number; 
  colored?: boolean;
  className?: string;
}) {
  const isPositive = value >= 0;
  const isNegative = value < 0;

  return (
    <span className={cn(
      "font-mono",
      colored && isPositive && "text-emerald-500",
      colored && isNegative && "text-rose-500",
      className
    )}>
      {new Intl.NumberFormat('en-US', {
        style: 'percent',
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }).format(value / 100)}
    </span>
  );
}

export function FormatNumber({ 
  value,
  className
}: { 
  value: number;
  className?: string;
}) {
  return (
    <span className={cn("font-mono", className)}>
      {new Intl.NumberFormat('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(value)}
    </span>
  );
}
