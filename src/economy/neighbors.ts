import { emptyGoods } from "./circulation";
import { batch } from "solid-js";
import { createRng } from "../rng";
import { Resource, type InventoryState } from "./inventory";
import { basePrice, type Charter, type Good } from "./district";
import { boroughs, type Borough } from "./metropolis";

const { Food, Commodities, Medicine, Tools, Engines } = Resource;
export const partnerSides = ["buy", "sell"] as const;
export type PartnerSide = (typeof partnerSides)[number];
export const neighborsByBorough = {
  riverside: { request: Food, input: Food, output: Medicine, recipe: 2, yield: 1, crew: 11 },
  foundry: { request: Tools, input: Commodities, output: Tools, recipe: 2, yield: 1, crew: 16 },
  uptown: { request: Medicine, input: Commodities, output: Food, recipe: 1, yield: 3, crew: 24 },
  heights: { request: Engines, input: Tools, output: Engines, recipe: 2, yield: 1, crew: 18 },
} as const satisfies Record<
  Borough,
  { request: Good; input: Good; output: Good; recipe: number; yield: number; crew: number }
>;
const actions = ["waiting", "buying", "working", "selling", "holding", "growing"] as const;
const decisions = ["supply", "give", "pass", "late", "credit", "collected", "settled", "tender"] as const;
const phases = ["pending", "default", "hearing", "cleared", "closed"] as const;
type Invoice = {
  borough: Borough;
  phase: (typeof phases)[number];
  wait: number;
  units: number;
  face: number;
  held: number;
  risk: number;
  standing: Record<Borough, number>;
};
type Decision = (typeof decisions)[number];
type Tender = {
  borough: Borough;
  good: Good;
  target: number;
  delivered: number;
  closes: number;
  reward: number;
  bonus: number;
};
type Invitation = { borough: Borough; closes: number; units: number; bid: number; requested: number };
const firm = () => ({
  active: false,
  level: 1,
  cash: 300,
  raw: 0,
  stock: 0,
  made: 0,
  sold: 0,
  action: "waiting" as (typeof actions)[number],
  quantity: 0,
  trust: 0,
  licensed: false,
  deals: 0,
  gifts: 0,
  tenders: 0,
  backstops: 0,
  festival: 0,
});
export const newNeighbors = () => ({
  firms: { riverside: firm(), foundry: firm(), uptown: firm(), heights: firm() },
  tender: null as Tender | null,
  offer: null as Invitation | null,
  invoice: null as Invoice | null,
  last: null as { borough: Borough; decision: Decision; amount: number } | null,
  visits: 0,
  cooldown: 0,
  flow: emptyGoods(),
});
type Neighbors = ReturnType<typeof newNeighbors>;
type Context = {
  circulation: InventoryState["circulation"];
  cycle: number;
  deliveries: number;
  charter: Charter | null;
  boroughs: readonly Borough[];
  pressure: Record<Good, number>;
  workforce: Record<Borough, number>;
  directed: (id: Borough, policy: "growth" | "supply") => boolean;
  wage: number;
  seed: number;
};

export const tenderPool = ({ tender }: Neighbors, id: Borough) =>
  tender?.borough === id ? tender.reward + tender.bonus : 0;
export const reservedCash = (state: Neighbors, id: Borough) =>
  tenderPool(state, id) + (state.offer?.borough === id ? state.offer.bid : 0);
export const intakeRoom = ({ level, raw }: ReturnType<typeof firm>) => Math.max(0, level * 12 - raw);

export function residents(state: Neighbors, borough: Borough) {
  const block = state.firms[borough];
  return block.active
    ? 36 + block.level * neighborsByBorough[borough].crew + block.trust * 24 + (block.festival ? 40 : 0)
    : 0;
}

export function neighborPrice(state: Neighbors, good: Good) {
  const goodwill = boroughs.reduce((sum, id) => {
    const { trust, festival } = state.firms[id];
    return neighborsByBorough[id].request === good ? sum + trust * 0.03 + (festival ? 0.25 : 0) : sum;
  }, 0);
  return 1 + state.flow[good] + goodwill;
}

// Only a voluntary credit sale can default. Half of the cash bid goes to
// escrow immediately. The buyer has five shifts to cover the balance.
function terms(state: Neighbors, offer: Invitation) {
  if (state.invoice && state.invoice.phase !== "closed") return null;
  if (offer.bid < 2 || !boroughs.some((b) => state.firms[b].deals)) return null;
  const { borough, units } = offer;
  const firm = state.firms[borough];
  const standing = state.invoice?.standing ?? { riverside: 0, foundry: 0, uptown: 0, heights: 0 };
  const risk = Math.max(5, 35 - 8 * standing[borough] - 4 * firm.trust - 2 * (firm.level - 1));
  return {
    borough,
    units,
    standing,
    risk,
    phase: "pending" as const,
    wait: 5,
    face: Math.ceil(offer.bid * 1.5),
    held: Math.floor(offer.bid / 2),
  };
}

function stepInvoice(state: Neighbors, context: Context) {
  const bill = state.invoice;
  if (!bill || (bill.phase !== "pending" && bill.phase !== "hearing")) return;
  if (bill.wait > 1) {
    state.invoice = { ...bill, wait: bill.wait - 1 };
    return;
  }
  const id = bill.borough;
  const firm = state.firms[id];
  const balance = bill.face - bill.held;
  const available = firm.cash - reservedCash(state, id);
  if (bill.phase === "pending") {
    const roll = createRng(context.seed + context.cycle * 997 + boroughs.indexOf(id)).sample();
    const refused = roll * 100 < bill.risk || available < balance;
    const score = Math.max(-2, Math.min(2, bill.standing[id] + (refused ? -1 : 1)));
    const standing = { ...bill.standing, [id]: score };
    if (refused) {
      state.invoice = { ...bill, phase: "default", wait: 0, standing };
      return;
    }
    state.firms[id] = { ...firm, cash: firm.cash - balance };
    state.invoice = { ...bill, phase: "cleared", wait: 0, held: bill.face, standing };
    return;
  }
  // An order attaches only uncommitted cash. If the firm is broke the
  // supplier can still take escrow, or wait for the next sale.
  const due = Math.min(balance, available);
  state.firms[id] = { ...firm, cash: firm.cash - due };
  state.invoice = { ...bill, wait: 0, held: bill.held + due, phase: due === balance ? "cleared" : "hearing" };
}

export function stepNeighbors(state: Neighbors, context: Context): Neighbors {
  const { cycle, seed, circulation } = context;
  if (state.tender && state.tender.closes <= cycle) state = { ...state, tender: null };
  if (context.deliveries < 3) return state;
  const next = { ...state, firms: { ...state.firms }, flow: { ...state.flow } };
  for (const key of Object.keys(next.flow) as Good[]) next.flow[key] *= 0.78;
  if (state.offer && state.offer.closes <= cycle) {
    next.last = { borough: state.offer.borough, decision: "late", amount: 0 };
    next.offer = null;
    next.cooldown = 4;
  }
  if (context.deliveries >= 5 && !next.tender && cycle > 0 && cycle % 18 === 0) {
    const borough = context.boroughs[(seed + Math.floor(cycle / 18)) % context.boroughs.length];
    const firm = next.firms[borough];
    const good = neighborsByBorough[borough].input;
    const target = Math.max(6, Math.min(24, 6 + firm.level * 3));
    const reward = Math.ceil(target * basePrice[good] * 1.35);
    const bonus = Math.max(4, Math.round(reward * 0.25));
    if (firm.active && firm.cash - reservedCash(next, borough) >= reward + bonus)
      next.tender = { borough, good, target, delivered: 0, closes: cycle + 16, reward, bonus };
  }
  for (const id of context.boroughs) {
    const current = state.firms[id];
    if (!current.active) {
      next.firms[id] = { ...current, active: true };
      continue;
    }
    const block = { ...current, festival: Math.max(0, current.festival - 1) };
    const plan = neighborsByBorough[id];
    const { input, output } = plan;
    if (context.directed(id, "growth")) {
      block.stock++;
      block.made++;
      circulation.note("factory", "neighbors", output, 1);
    }
    const spendable = block.cash - reservedCash(next, id);
    const batches = Math.min(context.workforce[id], block.level + Number(context.charter === "maker"));
    if (!batches) {
      next.firms[id] = { ...block, action: "waiting", quantity: 0 };
      continue;
    }
    const buyQuote = Math.max(
      1,
      Math.round(basePrice[input] * (1 + context.pressure[input]) * neighborPrice(state, input)),
    );
    const sellQuote = Math.max(
      1,
      Math.round(basePrice[output] * (1 + context.pressure[output]) * neighborPrice(state, output)),
    );
    // Stagger the shifts. Purchases and sales push the next local quote in opposite directions.
    const stage = (cycle + boroughs.indexOf(id) + seed) % 4;
    const upgrade = 120 * block.level;
    const discount = context.charter === "merchant" ? 0.06 : 0.16;
    block.quantity = 0;
    if (stage === 0 && block.level < 5 && block.sold >= 10 * block.level ** 2 && spendable >= upgrade + 150) {
      circulation.external("industry", "neighbors", upgrade);
      block.cash -= upgrade;
      block.level++;
      block.action = "growing";
    } else if (stage === 1 && block.raw >= plan.recipe && spendable >= context.wage) {
      const runs = Math.min(batches, Math.floor(block.raw / plan.recipe), Math.floor(spendable / context.wage));
      const payroll = Math.ceil(runs * context.wage);
      block.cash -= payroll;
      circulation.external("households", "neighbors", payroll);
      circulation.wage(payroll);
      circulation.note("neighbors", "factory", input, runs * plan.recipe);
      circulation.note("factory", "neighbors", output, runs * plan.yield);
      block.raw -= runs * plan.recipe;
      block.quantity = runs * plan.yield;
      block.stock += block.quantity;
      block.made += block.quantity;
      block.action = "working";
    } else if (block.stock && (stage === 2 || block.stock >= 3 * batches * plan.yield)) {
      if (context.pressure[output] < -discount && block.stock < 3 * batches * plan.yield) {
        block.action = "holding";
      } else {
        block.quantity = Math.min(block.stock, Math.floor(circulation.balance("wholesale") / sellQuote));
        circulation.external("wholesale", "neighbors", -block.quantity * sellQuote);
        circulation.move(output, block.quantity, "neighbors");
        block.sold += block.quantity;
        block.cash += block.quantity * sellQuote;
        block.stock -= block.quantity;
        block.action = block.quantity ? "selling" : "holding";
        next.flow[output] = Math.max(-0.15, next.flow[output] - 0.016 * block.quantity);
      }
    } else if (block.raw < batches * plan.recipe && (stage === 0 || !block.raw)) {
      const extra = context.charter === "broker" && context.pressure[input] < 0 ? 1 : 0;
      const units = Math.min(
        circulation.available(input),
        (batches + extra) * plan.recipe - block.raw,
        Math.floor(spendable / buyQuote),
      );
      if (units > 0 && (context.pressure[input] <= discount || !block.raw)) {
        circulation.move(input, -units, "neighbors");
        circulation.external("wholesale", "neighbors", units * buyQuote);
        block.cash -= units * buyQuote;
        block.raw += units;
        block.quantity = units;
        block.action = "buying";
        next.flow[input] = Math.min(0.15, next.flow[input] + 0.012 * units);
      } else block.action = "holding";
    } else block.action = "waiting";
    next.firms[id] = block;
  }
  stepInvoice(next, context);
  if (next.offer) return next;
  if (next.cooldown) {
    next.cooldown--;
    return next;
  }
  // Supply partners get a second turn in every invitation rotation.
  const rotation = [...context.boroughs, ...context.boroughs.filter((b) => context.directed(b, "supply"))];
  const borough = rotation[(seed + next.visits) % rotation.length];
  const contact = next.firms[borough];
  const plan = neighborsByBorough[borough];
  const random = createRng(seed + next.visits * 381);
  const units = Math.max(
    plan.recipe,
    Math.ceil((20 + contact.level * 10 + random.sample() * 12) / basePrice[plan.input]),
  );
  const bid = Math.min(
    contact.cash - reservedCash(next, borough),
    Math.ceil(units * basePrice[plan.input] * (1.4 + Math.min(5, contact.deals) * 0.08)),
  );
  const budget = contact.trust === 4 ? 35 : 32 + 28 * contact.trust;
  const requested = Math.ceil((budget + random.sample() * 10) / basePrice[plan.request]);
  next.offer = { borough, closes: cycle + 18, units, bid, requested };
  next.visits++;
  return next;
}

function gainTrust(block: ReturnType<typeof firm>) {
  block.trust = Math.min(4, block.trust + 1);
  if (block.trust === 4) block.festival = 24;
}

export function createResponse(
  read: () => Neighbors,
  write: (state: Neighbors) => void,
  inventory: InventoryState,
  pay: (amount: number) => void,
  qualifiesBonus: (tender: Tender) => boolean,
) {
  const deliverTender = () =>
    batch(() => {
      const state = read();
      const { tender } = state;
      if (!tender) return;
      const { borough, good, target, reward, bonus } = tender;
      const sent = Math.min(target - tender.delivered, Math.floor(inventory.resources()[good]));
      if (sent <= 0) return;
      inventory.circulation.note("wallet", "neighbors", good, sent);
      inventory.removeResource(good, sent);
      const block = { ...state.firms[borough] };
      block.raw += sent;
      const firms = { ...state.firms, [borough]: block };
      const delivered = tender.delivered + sent;
      if (delivered < target) {
        write({ ...state, firms, tender: { ...tender, delivered } });
        return;
      }
      const payout = reward + (qualifiesBonus(tender) ? bonus : 0);
      pay(payout);
      block.cash -= payout;
      block.tenders++;
      gainTrust(block);
      write({ ...state, firms, tender: null, last: { borough, decision: "tender", amount: payout } });
    });
  const respond = (offer: Invitation, decision: "supply" | "credit" | "give" | "pass") =>
    batch(() => {
      const state = read();
      if (state.offer !== offer) return;
      const id = offer.borough;
      const block = { ...state.firms[id] };
      const plan = neighborsByBorough[id];
      let invoice = state.invoice;
      if (decision === "supply" || decision === "credit") {
        if (offer.bid <= 0 || inventory.resources()[plan.input] < offer.units) return;
        if (decision === "credit") {
          invoice = terms(state, offer);
          if (!invoice) return;
          block.cash -= invoice.held;
        } else {
          pay(offer.bid);
          block.cash -= offer.bid;
          // Rebuild a damaged credit record with cash sales.
          if (invoice && invoice.standing[id] < 0)
            invoice = { ...invoice, standing: { ...invoice.standing, [id]: invoice.standing[id] + 1 } };
        }
        inventory.circulation.note("wallet", "neighbors", plan.input, offer.units);
        inventory.removeResource(plan.input, offer.units);
        block.raw += offer.units;
        block.deals++;
      } else if (decision === "give") {
        if (inventory.resources()[plan.request] < offer.requested) return;
        inventory.circulation.note("wallet", "table", plan.request, offer.requested);
        inventory.removeResource(plan.request, offer.requested);
        block.gifts++;
        gainTrust(block);
      }
      write({
        ...state,
        firms: { ...state.firms, [id]: block },
        invoice,
        offer: null,
        cooldown: 5,
        last: {
          borough: id,
          decision,
          amount: decision === "supply" ? offer.bid : decision === "credit" ? invoice!.face : 0,
        },
      });
    });
  const resolveInvoice = (bill: Invoice, action: "petition" | "cash") =>
    batch(() => {
      const state = read();
      if (state.invoice !== bill || bill.phase === "closed" || bill.phase === "pending") return;
      if (action === "petition") {
        if (bill.phase !== "default") return;
        write({ ...state, invoice: { ...bill, phase: "hearing", wait: 6 } });
        return;
      }
      pay(bill.held);
      write({
        ...state,
        invoice: { ...bill, phase: "closed", wait: 0, held: 0 },
        last: {
          borough: bill.borough,
          decision: bill.phase === "cleared" ? "collected" : "settled",
          amount: bill.held,
        },
      });
    });
  return { deliverTender, respond, resolveInvoice, creditTerms: (offer: Invitation) => terms(read(), offer) };
}

export function validNeighbors(state: Neighbors) {
  const count = (value: number) => Number.isSafeInteger(value) && value >= 0;
  const { offer, last, invoice, tender } = state;
  return (
    (tender === null ||
      (!!tender &&
        Object.keys(tender).length === 7 &&
        boroughs.includes(tender.borough) &&
        state.firms[tender.borough].active &&
        tender.good === neighborsByBorough[tender.borough].input &&
        count(tender.target) &&
        tender.target > 0 &&
        count(tender.delivered) &&
        tender.delivered < tender.target &&
        count(tender.reward) &&
        tender.reward > 0 &&
        count(tender.bonus) &&
        tender.bonus > 0 &&
        count(tender.closes) &&
        reservedCash(state, tender.borough) <= state.firms[tender.borough].cash)) &&
    (invoice === null ||
      (boroughs.includes(invoice.borough) &&
        state.firms[invoice.borough].active &&
        phases.includes(invoice.phase) &&
        count(invoice.units) &&
        invoice.units > 0 &&
        count(invoice.face) &&
        invoice.face >= 3 &&
        count(invoice.wait) &&
        invoice.wait <= 6 &&
        (invoice.phase === "pending"
          ? invoice.wait > 0 && invoice.wait <= 5
          : invoice.phase === "hearing" || invoice.wait === 0) &&
        count(invoice.risk) &&
        invoice.risk >= 5 &&
        invoice.risk <= 51 &&
        count(invoice.held) &&
        (invoice.phase === "closed"
          ? invoice.held === 0
          : invoice.phase === "cleared"
            ? invoice.held === invoice.face
            : invoice.held > 0 && invoice.held < invoice.face) &&
        !!invoice.standing &&
        boroughs.every((b) => Number.isInteger(invoice.standing[b]) && Math.abs(invoice.standing[b]) <= 2))) &&
    count(state.visits) &&
    count(state.cooldown) &&
    state.cooldown <= 5 &&
    boroughs.every((id) => {
      const f = state.firms[id];
      return (
        actions.includes(f.action) &&
        f.level <= 5 &&
        f.level >= 1 &&
        typeof f.licensed === "boolean" &&
        count(f.backstops) &&
        f.backstops <= 4 &&
        count(f.tenders) &&
        f.trust === Math.min(f.gifts + f.backstops + f.tenders + Number(f.licensed), 4) &&
        count(f.festival) &&
        f.festival <= 24 &&
        [f.cash, f.raw, f.stock, f.made, f.sold, f.quantity, f.level, f.trust, f.deals, f.gifts].every(count) &&
        f.sold + f.stock === f.made
      );
    }) &&
    Object.values(state.flow).every((n) => Math.abs(n) <= 0.15) &&
    (offer === null ||
      (boroughs.includes(offer.borough) &&
        state.firms[offer.borough].active &&
        count(offer.units) &&
        offer.units > 0 &&
        count(offer.requested) &&
        offer.requested > 0 &&
        count(offer.closes) &&
        count(offer.bid) &&
        offer.bid <= state.firms[offer.borough].cash)) &&
    (last === null || (boroughs.includes(last.borough) && decisions.includes(last.decision) && count(last.amount)))
  );
}
