import {
  pgTable,
  text,
  serial,
  timestamp,
  doublePrecision,
  boolean,
  unique,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const tradesTable = pgTable(
  "trades",
  {
    id: serial("id").primaryKey(),
    timestamp: text("timestamp").notNull(), // "YYYY-MM-DD HH:MM:SS"
    symbol: text("symbol").notNull(),
    direction: text("direction").notNull(), // "Long" | "Short"
    pnl: doublePrecision("pnl").notNull(),
    balance: doublePrecision("balance").notNull(), // running balance after this trade
    notes: text("notes"),
    tags: text("tags").array().notNull().default([]),
    potentialDuplicate: boolean("potential_duplicate").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    // Deduplication: a trade is unique by its full fingerprint.
    // Two trades can share timestamp+symbol+direction+pnl only if the running balance differs
    // (i.e. they are genuinely back-to-back different trades, not import duplicates).
    unique("trades_dedup_unique").on(
      table.timestamp,
      table.symbol,
      table.direction,
      table.pnl,
      table.balance
    ),
  ]
);

export const insertTradeSchema = createInsertSchema(tradesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertTrade = z.infer<typeof insertTradeSchema>;
export type Trade = typeof tradesTable.$inferSelect;
