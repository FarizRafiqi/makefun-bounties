import {
  BPS,
  runBot,
  type Batch,
  type BotState,
  type Curve,
  type OrderInput,
  type Pubkey,
} from './vendor/makefun-bot.ts';

const FEE_BPS = 125n;
const MIN_BUY_LAMPORTS = 15_000_000n; // 0.015 SOL (> 0.01 SOL guardrail)
const STAKE_LAMPORTS = 350_000_000n; // 0.35 SOL target per trade (scaled by 1% reserve cap)

const MIN_AGE_SLOTS = 20;
const HIGH_WINDOW = 35;
const MIN_REAL_SOL = 20_000_000_000n; // 20 SOL
const MAX_REAL_SOL = 65_000_000_000n; // 65 SOL
const DD_MIN = 0.24;
const DD_MAX = 0.50;

const TAKE_PROFIT = 1.15; // +15%
const STOP_LOSS = 0.88; // -12%
const MAX_HOLD_SLOTS = 35;
const COOLDOWN_SLOTS = 120;
const MAX_ENTRIES_PER_COIN = 2;

const BUY_SLIP_BPS = 1500;
const SELL_SLIP_BPS = 5000;

interface Tick {
  slot: number;
  isBuy: boolean;
  sol: bigint;
  price: number;
}

interface CoinBook {
  createSlot: number;
  ticks: Tick[];
  entries: number;
  coolUntil: number;
  entrySlot: number;
  exiting: boolean;
}

function getBook(books: Map<Pubkey, CoinBook>, mint: Pubkey, slot: number): CoinBook {
  let b = books.get(mint);
  if (b === undefined) {
    b = {
      createSlot: slot,
      ticks: [],
      entries: 0,
      coolUntil: -1,
      entrySlot: -1,
      exiting: false,
    };
    books.set(mint, b);
  }
  return b;
}

function liqValue(curve: Curve, tokens: bigint | string | number): bigint {
  const tok = BigInt(tokens);
  if (tok <= 0n) return 0n;
  const vq = BigInt(curve.virtual_quote_reserves);
  const vt = BigInt(curve.virtual_token_reserves);
  const rq = BigInt(curve.real_quote_reserves);
  if (vt + tok === 0n) return 0n;
  let q = (tok * vq) / (vt + tok);
  if (q > rq) q = rq;
  return q - (q * FEE_BPS + BPS - 1n) / BPS;
}

function hasPending(state: BotState, mint: Pubkey): boolean {
  for (const p of state.pending.values()) {
    if (p.order.mint === mint) return true;
  }
  return false;
}

const books = new Map<Pubkey, CoinBook>();

await runBot({
  onBatch(state: BotState, batch: Batch): OrderInput[] {
    const slot = batch.slot;
    const touched = new Set<Pubkey>();

    for (const e of batch.events) {
      if (e.event === 'CreateEvent') {
        getBook(books, e.mint, e.slot);
      } else if (e.event === 'TradeEvent') {
        const b = getBook(books, e.mint, e.slot);
        const vq = Number(e.virtual_quote_reserves ?? e.virtual_sol_reserves);
        const vt = Number(e.virtual_token_reserves);
        const sol = BigInt(e.quote_amount ?? e.sol_amount);
        const price = vt > 0 ? vq / vt : 0;
        b.ticks.push({ slot: e.slot, isBuy: e.is_buy, sol, price });
        const cutoff = slot - HIGH_WINDOW - 10;
        while (b.ticks.length > 0 && b.ticks[0].slot < cutoff) b.ticks.shift();
        touched.add(e.mint);
      }
    }

    const orders: OrderInput[] = [];
    const { caps } = state.hello;
    const txFee = state.txFeeLamports();
    let freeCash = state.freeCashLamports();
    let openSlots = caps.max_open_positions - state.committedPositionCount();

    // 1. Manage open positions: fast TP / SL / time exit
    for (const [mint, pos] of state.positions) {
      const b = books.get(mint);
      const curve = state.curves.get(mint);
      if (b === undefined || curve === undefined || curve.complete) continue;
      const tok = BigInt(pos.token_amount);
      if (tok <= 0n) {
        b.exiting = false;
        continue;
      }
      if (b.exiting || hasPending(state, mint)) continue;

      if (b.entrySlot < 0) b.entrySlot = slot;
      const val = liqValue(curve, tok);
      const costNum = Number(pos.cost_lamports);
      const valNum = Number(val);
      const heldSlots = slot - b.entrySlot;

      const hitTp = costNum > 0 && valNum >= costNum * TAKE_PROFIT;
      const hitSl = costNum > 0 && valNum <= costNum * STOP_LOSS;
      const hitTime = heldSlots >= MAX_HOLD_SLOTS;

      if (hitTp || hitSl || hitTime) {
        if (orders.length < caps.max_orders_per_batch && freeCash >= txFee) {
          orders.push({
            side: 'sell',
            mint,
            token_amount: tok,
            max_slippage_bps: SELL_SLIP_BPS,
          });
          b.exiting = true;
          b.coolUntil = slot + COOLDOWN_SLOTS;
          b.entrySlot = -1;
          freeCash -= txFee;
        }
      }
    }

    // 2. Scan touched liquid curves for sharp panic-dip entries
    if (openSlots > 0 && orders.length < caps.max_orders_per_batch) {
      for (const mint of touched) {
        if (openSlots <= 0 || orders.length >= caps.max_orders_per_batch) break;
        if (state.positions.has(mint) || hasPending(state, mint)) continue;

        const curve = state.curves.get(mint);
        const b = books.get(mint);
        if (curve === undefined || b === undefined || curve.complete) continue;
        if (b.entries >= MAX_ENTRIES_PER_COIN || slot < b.coolUntil) continue;
        if (slot - b.createSlot < MIN_AGE_SLOTS) continue;

        const rq = BigInt(curve.real_quote_reserves);
        if (rq < MIN_REAL_SOL || rq > MAX_REAL_SOL) continue;
        if (b.ticks.length < 5) continue;

        const lastTick = b.ticks[b.ticks.length - 1];
        if (!lastTick.isBuy || lastTick.price <= 0) continue;

        let highPrice = 0;
        for (let i = b.ticks.length - 1; i >= 0; i--) {
          const t = b.ticks[i];
          if (t.slot < slot - HIGH_WINDOW) break;
          if (t.price > highPrice) highPrice = t.price;
        }
        if (highPrice <= 0) continue;

        const dd = 1 - lastTick.price / highPrice;
        if (dd < DD_MIN || dd > DD_MAX) continue;

        const cap = (state.maxBuyLamports(mint) * 92n) / 100n;
        const amt = cap < STAKE_LAMPORTS ? cap : STAKE_LAMPORTS;
        if (amt < MIN_BUY_LAMPORTS || freeCash < amt + txFee) continue;

        orders.push({
          side: 'buy',
          mint,
          quote_lamports: amt,
          max_slippage_bps: BUY_SLIP_BPS,
        });
        b.entries += 1;
        b.entrySlot = slot;
        b.exiting = false;
        freeCash -= amt + txFee;
        openSlots -= 1;
      }
    }

    return orders;
  },
});
