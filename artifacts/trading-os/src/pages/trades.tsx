import { useState } from "react";
import { 
  useListTrades, 
  ListTradesDirection, 
  ListTradesOutcome,
  useDeleteTrade,
  getListTradesQueryKey
} from "@workspace/api-client-react";
import { motion, AnimatePresence } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { FormatCurrency } from "@/components/formatters";
import { Search, FilterX, Trash2, Edit2, ChevronLeft, ChevronRight, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export function Trades() {
  const [page, setPage] = useState(1);
  const pageSize = 20;
  
  // Filters
  const [symbol, setSymbol] = useState("");
  const [direction, setDirection] = useState<ListTradesDirection | "all">("all");
  const [outcome, setOutcome] = useState<ListTradesOutcome | "all">("all");

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const queryParams = {
    page,
    pageSize,
    symbol: symbol || undefined,
    direction: direction !== "all" ? direction as ListTradesDirection : undefined,
    outcome: outcome !== "all" ? outcome as ListTradesOutcome : undefined,
  };

  const { data, isLoading } = useListTrades(queryParams, {
    query: {
      queryKey: getListTradesQueryKey(queryParams)
    }
  });

  const deleteTrade = useDeleteTrade();

  const handleDelete = (id: number) => {
    deleteTrade.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Trade deleted", description: "The trade has been removed from your history." });
        queryClient.invalidateQueries({ queryKey: ["/api/trades"] });
        queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to delete trade.", variant: "destructive" });
      }
    });
  };

  const resetFilters = () => {
    setSymbol("");
    setDirection("all");
    setOutcome("all");
    setPage(1);
  };

  const totalPages = data ? Math.ceil(data.total / pageSize) : 1;

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-[1600px] mx-auto flex flex-col h-[calc(100vh-2rem)]">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Trade History</h1>
          <p className="text-sm text-muted-foreground mt-1">Review and analyze your past trades.</p>
        </div>
        
        <Button className="shrink-0" onClick={() => toast({title: "New Trade", description: "Dialog would open here."})}>
          Log Trade
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 shrink-0 p-4 bg-card border border-border rounded-lg shadow-sm">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search symbol..." 
            className="pl-9 bg-background" 
            value={symbol}
            onChange={(e) => {
              setSymbol(e.target.value);
              setPage(1);
            }}
          />
        </div>
        
        <Select 
          value={direction} 
          onValueChange={(v) => { setDirection(v as any); setPage(1); }}
        >
          <SelectTrigger className="w-[140px] bg-background">
            <SelectValue placeholder="Direction" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Directions</SelectItem>
            <SelectItem value="Long">Long</SelectItem>
            <SelectItem value="Short">Short</SelectItem>
          </SelectContent>
        </Select>

        <Select 
          value={outcome} 
          onValueChange={(v) => { setOutcome(v as any); setPage(1); }}
        >
          <SelectTrigger className="w-[140px] bg-background">
            <SelectValue placeholder="Outcome" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Outcomes</SelectItem>
            <SelectItem value="win">Win</SelectItem>
            <SelectItem value="loss">Loss</SelectItem>
            <SelectItem value="breakeven">Break Even</SelectItem>
          </SelectContent>
        </Select>

        {(symbol || direction !== "all" || outcome !== "all") && (
          <Button variant="ghost" onClick={resetFilters} className="px-3 shrink-0">
            <FilterX className="h-4 w-4 mr-2" />
            Clear
          </Button>
        )}
      </div>

      <div className="rounded-md border border-border bg-card shadow-sm flex-1 overflow-hidden flex flex-col">
        <div className="flex-1 overflow-auto">
          <Table>
            <TableHeader className="bg-muted/50 sticky top-0 z-10">
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-[160px]">Timestamp</TableHead>
                <TableHead>Symbol</TableHead>
                <TableHead>Direction</TableHead>
                <TableHead className="text-right">P&L</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead className="w-[100px] text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 10 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-16 rounded-full" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-16 rounded-full" /></TableCell>
                    <TableCell className="text-right"><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                    <TableCell className="text-right"><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                    <TableCell><Skeleton className="h-8 w-16 ml-auto" /></TableCell>
                  </TableRow>
                ))
              ) : data?.trades.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-48 text-center text-muted-foreground">
                    No trades found matching your filters.
                  </TableCell>
                </TableRow>
              ) : (
                <AnimatePresence initial={false}>
                  {data?.trades.map((trade) => (
                    <motion.tr
                      key={trade.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="group border-b border-border hover:bg-muted/50 transition-colors"
                    >
                      <TableCell className="font-mono text-sm text-muted-foreground">
                        {new Date(trade.timestamp).toLocaleString(undefined, {
                          month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                        })}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="font-medium font-mono">{trade.symbol}</span>
                          {trade.potentialDuplicate && (
                            <div className="group/tooltip relative flex items-center">
                              <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                              <span className="absolute left-full ml-2 px-2 py-1 bg-popover border border-border text-xs rounded opacity-0 group-hover/tooltip:opacity-100 transition-opacity whitespace-nowrap z-50 pointer-events-none">
                                Potential duplicate trade
                              </span>
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge 
                          variant="outline" 
                          className={trade.direction === 'Long' 
                            ? 'text-emerald-500 border-emerald-500/20 bg-emerald-500/10 font-normal' 
                            : 'text-rose-500 border-rose-500/20 bg-rose-500/10 font-normal'}
                        >
                          {trade.direction}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <FormatCurrency value={trade.pnl} colored />
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground font-mono">
                        <FormatCurrency value={trade.balance} />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete Trade</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Are you sure you want to delete this trade? This will recalculate your stats and equity curve. This action cannot be undone.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction onClick={() => handleDelete(trade.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                                  {deleteTrade.isPending ? "Deleting..." : "Delete Trade"}
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </TableCell>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              )}
            </TableBody>
          </Table>
        </div>
        
        {/* Pagination footer */}
        <div className="border-t border-border p-3 flex items-center justify-between bg-muted/20 shrink-0">
          <div className="text-sm text-muted-foreground">
            {data ? `Showing ${(page - 1) * pageSize + 1} to ${Math.min(page * pageSize, data.total)} of ${data.total} entries` : "Loading..."}
          </div>
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1 || isLoading}
            >
              <ChevronLeft className="h-4 w-4 mr-1" />
              Previous
            </Button>
            <div className="text-sm font-medium px-2">
              {page} / {totalPages}
            </div>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages || isLoading}
            >
              Next
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
