import { batch } from "solid-js";
import { clamp } from "../utils";
import type { Circulation } from "./circulation";
import type { DistrictSnapshot } from "./district";

export const blocs = ["labor", "mainStreet", "industry"] as const;
type Bloc = (typeof blocs)[number];
const agenda = [
  ["wages", "immigration"],
  ["services", "tax"],
  ["credit", "exchange"],
] as const;
type Law = (typeof agenda)[number][number];
type Level = 0 | 1 | 2;
type Code = Record<Law, Level>;
type Polls = Record<Bloc, number>;
export const civicCharters = ["transitAct", "greenBelt", "tariffShield", "welfareCompact"] as const;
type CivicCharter = (typeof civicCharters)[number];
export const charterTerms = {
  transitAct: { cost: 14, recipient: "employers", labor: 5, mainStreet: 4, industry: -3 },
  greenBelt: { cost: 10, recipient: "households", labor: 4, mainStreet: 5, industry: -4 },
  tariffShield: { cost: 0, recipient: "industry", labor: -5, mainStreet: 2, industry: 7 },
  welfareCompact: { cost: 16, recipient: "households", labor: 8, mainStreet: 0, industry: -6 },
} as const;
const borrowingCost = { AAA: 30, AA: 33, A: 36, BBB: 39, BB: 42 };
const base: Code = { wages: 0, immigration: 0, services: 0, tax: 0, credit: 0, exchange: 0 };
export const laws = agenda.flat();
export const pledges = { labor: "wages", mainStreet: "services", industry: "immigration" } as const;
const leanings: Record<Law, Polls> = {
  wages: { labor: 15, mainStreet: 3, industry: -11 },
  immigration: { labor: -6, mainStreet: 7, industry: 12 },
  services: { labor: 10, mainStreet: 12, industry: -6 },
  tax: { labor: 9, mainStreet: -5, industry: -12 },
  credit: { labor: 3, mainStreet: -9, industry: -7 },
  exchange: { labor: -7, mainStreet: -3, industry: 14 },
};
const poll = (value: (b: Bloc) => number): Polls => ({
  labor: value("labor"),
  mainStreet: value("mainStreet"),
  industry: value("industry"),
});

// A pact exchanges city matching funds and two statutory commitments for
// a bloc's votes now and a permanent investment after the ballot.
const newLaborMarket = () => ({
  projects: poll(() => 0),
  pact: null as Bloc | null,
  last: null as { bloc: Bloc; kept: boolean } | null,
});
type LaborMarket = ReturnType<typeof newLaborMarket>;
const requirements = {
  labor: ["wages", "services"],
  mainStreet: ["tax", "credit"],
  industry: ["immigration", "exchange"],
} as const;
function demands(b: Bloc, market: LaborMarket, draft: Code) {
  const lower = b === "mainStreet";
  const target: Level = market.projects[b] === 0 ? 1 : lower ? 0 : 2;
  return requirements[b].map((law) => {
    const gap = lower ? draft[law] - target : target - draft[law];
    return { law, target, lower, met: gap <= 0, possible: gap <= 1 };
  });
}
const walkout = (market: LaborMarket) => (market.last?.kept === false ? market.last.bloc : null);
const validMarket = (market: LaborMarket) =>
  !!market?.projects &&
  blocs.every((b) => count(market.projects[b]) && market.projects[b] <= 3) &&
  (market.last === null ||
    (!!market.last && blocs.includes(market.last.bloc) && typeof market.last.kept === "boolean")) &&
  (market.pact === null ||
    (blocs.includes(market.pact) && market.projects[market.pact] < 3 && market.pact !== walkout(market)));

export const grantCost = 12;
const grantDuration = 12;
export const payees = ["bank", "households", "industry", "employers"] as const;
type Accounts = Record<(typeof payees)[number], number>;
const sum = (accounts: Accounts) => payees.reduce((total, id) => total + accounts[id], 0);
const partners = { labor: "households", mainStreet: "employers", industry: "industry" } as const;
export const issues = [40, 120] as const;
type Issue = (typeof issues)[number];
export const services = ["health", "education"] as const;
type Service = (typeof services)[number];
const newService = () => ({ term: 0, seats: 0, until: poll(() => 0), personal: 0 });
export const newCouncil = () => ({
  laborMarket: null as LaborMarket | null,
  grant: null as { recipient: Bloc; until: number; term: number } | null,
  code: { ...base },
  treasury: 24,
  arrears: { bank: 0, households: 0, industry: 0, employers: 0 },
  printedTerm: 0,
  publicJobs: 0,
  activeCharter: null as CivicCharter | null,
  charterTerm: 0,
  legitimacy: poll(() => 50),
  publicServices: { health: newService(), education: newService() },
  bond: 0,
  collected: 0,
  ticket: null as Bloc | null,
  promised: 0 as Level,
  favor: 0,
  hearing: 0,
  due: 0,
  support: poll(() => 48),
  votes: 0,
  wins: 0,
  defeats: 0,
  bills: 0,
  last: null as Law | "forum" | null,
});
type Council = ReturnType<typeof newCouncil>;
const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
export const validCouncil = (c: Council) =>
  !!c?.code &&
  (c.laborMarket === null || (c.wins > 0 && validMarket(c.laborMarket) && (!c.laborMarket.pact || !!c.ticket))) &&
  (c.grant === null ||
    (!!c.grant && blocs.includes(c.grant.recipient) && count(c.grant.until) && count(c.grant.term))) &&
  laws.every((key) => [0, 1, 2].includes(c.code[key])) &&
  !!c.support &&
  blocs.every((b) => count(c.support[b]) && c.support[b] <= 100) &&
  [c.favor, c.hearing, c.promised, c.due, c.wins, c.defeats, c.votes, c.bills, c.collected].every(count) &&
  (c.bond === 0 || (count(c.bond) && c.bond >= 30 && c.bond <= 48 && c.bond % 3 === 0)) &&
  count(c.publicJobs) &&
  c.publicJobs <= 6 &&
  (!c.publicJobs || c.wins > 0) &&
  count(c.charterTerm) &&
  (c.activeCharter === null
    ? c.charterTerm <= c.wins + c.defeats
    : civicCharters.includes(c.activeCharter) && c.charterTerm === c.wins + c.defeats + 1) &&
  count(c.treasury) &&
  count(c.printedTerm) &&
  c.printedTerm <= c.wins + c.defeats + 1 &&
  payees.every((id) => count(c.arrears[id])) &&
  blocs.every((bloc) => count(c.legitimacy[bloc]) && c.legitimacy[bloc] <= 100) &&
  services.every((service) => {
    const s = c.publicServices[service];
    return (
      count(s.term) &&
      s.term <= c.wins + c.defeats + 1 &&
      count(s.seats) &&
      s.seats <= 2 &&
      count(s.personal) &&
      blocs.every((bloc) => count(s.until[bloc]))
    );
  }) &&
  c.hearing <= 3 &&
  c.promised <= 2 &&
  c.favor <= 3 &&
  c.votes <= 100 &&
  (c.ticket === null ? c.due === 0 && c.hearing === 0 : blocs.includes(c.ticket) && c.promised > 0) &&
  (c.last === null || c.last === "forum" || laws.includes(c.last));

export function createCouncil(
  state: () => DistrictSnapshot,
  write: (c: Council) => void,
  seed: () => number,
  enabled: () => boolean,
  circulation: Circulation,
  otherShops: () => number,
) {
  const office = () => state().council;
  const code = () => office().code;
  const change = (patch: Partial<Council>) => write({ ...office(), ...patch });
  const term = () => office().wins + office().defeats + 1;
  const unpaid = () => sum(office().arrears);
  const net = () => office().treasury - unpaid();
  const legitimacy = (bloc: Bloc) => office().legitimacy[bloc];
  const relate = (bloc: Bloc, amount: number) =>
    change({ legitimacy: { ...office().legitimacy, [bloc]: clamp(legitimacy(bloc) + amount, 0, 100) } });
  const lobby = (bloc: Bloc) => {
    const { influence } = circulation.state();
    if (influence < 2) return;
    circulation.update({ influence: influence - 2 });
    change({ support: { ...office().support, [bloc]: Math.min(100, office().support[bloc] + 6) } });
    relate(bloc, 2);
  };
  // Taxes, borrowing and issuance go to the same treasury. Settle existing
  // invoices before making any newly available cash discretionary.
  const settle = (cash: number, expenses: Accounts) => {
    const arrears = { ...office().arrears };
    for (const id of payees) {
      const due = arrears[id] + expenses[id];
      const paid = Math.min(due, cash);
      if (paid) circulation.external(id, "treasury", paid);
      cash -= paid;
      arrears[id] = due - paid;
    }
    change({ treasury: cash, arrears });
  };
  const deposit = (amount: number) =>
    settle(office().treasury + amount, { bank: 0, households: 0, industry: 0, employers: 0 });
  const disburse = (id: keyof Accounts, amount: number) => {
    if (office().treasury < amount || !circulation.external(id, "treasury", amount)) return false;
    change({ treasury: office().treasury - amount });
    return true;
  };
  const opposition = () => blocs[(Math.abs(seed()) + term()) % blocs.length];
  const promise = (b: Bloc): Level => (code()[pledges[b]] === 0 ? 1 : 2);
  const stand = (b: Bloc) => {
    if (!enabled() || office().ticket) return;
    change({
      ticket: b,
      promised: promise(b),
      favor: state().work.deals.Government === "partner" ? 3 : 2,
      support: poll((v) => 47 + (b === v ? 6 : 0) - (opposition() === v ? 5 : 0)),
      last: null,
    });
  };
  const working = () => !!office().due;
  const ready = () => enabled() && !!office().ticket && !working() && office().hearing < agenda.length;
  const setPublicJobs = (publicJobs: number) => {
    if (ready() && office().wins && count(publicJobs) && publicJobs <= 6 && publicJobs !== office().publicJobs)
      change({ publicJobs });
  };
  const passCharter = (id: CivicCharter) =>
    batch(() => {
      if (!ready() || office().charterTerm === term()) return;
      const terms = charterTerms[id];
      if (!disburse(terms.recipient, terms.cost)) return;
      change({
        activeCharter: id,
        charterTerm: term(),
        support: poll((b) => clamp(office().support[b] + terms[b], 0, 100)),
      });
    });
  const incumbent = () => office().votes > 50 && office().wins > 0;
  const canPrint = () => ready() && incumbent() && office().printedTerm !== term();
  const oppositionCost = (amount: Issue) => (amount === 40 ? 5 : 13);
  const print = (amount: Issue) =>
    batch(() => {
      if (!canPrint() || !issues.includes(amount)) return;
      circulation.issue(amount);
      deposit(amount);
      change({
        printedTerm: term(),
        support: poll((b) => Math.max(0, office().support[b] - oppositionCost(amount))),
        legitimacy: poll((b) => Math.max(0, legitimacy(b) - amount / 20)),
      });
    });
  const serviceCost = (service: Service) => (service === "health" ? 10 : 8);
  const programFor = (service: Service) => office().publicServices[service];
  const serviceOpen = (service: Service) => programFor(service).term === term();
  const seats = (service: Service) => (serviceOpen(service) ? programFor(service).seats : 0);
  const served = (bloc: Bloc, service: Service) => programFor(service).until[bloc] > state().cycle;
  const serviceUpdate = (service: Service, patch: Partial<ReturnType<typeof newService>>) =>
    change({ publicServices: { ...office().publicServices, [service]: { ...programFor(service), ...patch } } });
  const commission = (service: Service) =>
    batch(() => {
      if (!ready() || !office().wins || serviceOpen(service)) return;
      if (!disburse(service === "health" ? "industry" : "employers", serviceCost(service))) return;
      serviceUpdate(service, { term: term(), seats: 2 });
    });
  const canEnroll = (service: Service, recipient: Bloc | "self") =>
    ready() &&
    seats(service) > 0 &&
    (recipient === "self" ? programFor(service).personal <= state().cycle : !served(recipient, service));
  const enroll = (service: Service, recipient: Bloc | "self") =>
    batch(() => {
      if (!canEnroll(service, recipient)) return false;
      const remaining = seats(service) - 1;
      const until = state().cycle + grantDuration;
      if (recipient === "self") {
        serviceUpdate(service, { seats: remaining, personal: until });
        change({ legitimacy: poll((b) => Math.max(0, legitimacy(b) - 2)) });
      } else {
        serviceUpdate(service, { seats: remaining, until: { ...programFor(service).until, [recipient]: until } });
        relate(recipient, 6);
        change({ support: poll((b) => Math.min(100, office().support[b] + (b === recipient ? 3 : 0))) });
      }
      return true;
    });
  const market = () => office().laborMarket;
  const projects = (b: Bloc) => market()?.projects[b] ?? 0;
  const pact = () => market()?.pact ?? null;
  const protest = () => {
    const board = market();
    return board && walkout(board);
  };
  const pactPoll = (draft: Code) => {
    const b = pact();
    return !b ? 0 : demands(b, market()!, draft).every((d) => d.met) ? 5 : -12;
  };
  const residents = () => Object.values(state().metro.population).reduce((a, b) => a + b, 0);
  const skills = () =>
    Math.max(0, 2 + projects("labor") * 2 + Math.min(3, state().academy.books.length) - projects("mainStreet"));
  const offer = (b: Bloc) => {
    const board = market()!;
    const terms = demands(b, board, code());
    const cost = 12 + board.projects[b] * 4;
    const reason =
      board.projects[b] >= 3
        ? "built"
        : b === protest()
          ? "strike"
          : b === "mainStreet" && !skills()
            ? "train"
            : terms.some((t) => !t.possible)
              ? "delay"
              : cost > office().treasury
                ? "funds"
                : null;
    return { terms, cost, reason } as const;
  };
  const sign = (b: Bloc) => {
    const board = market();
    if (!board || !ready() || office().hearing || board.pact) return;
    const { cost, reason } = offer(b);
    if (reason || !disburse(partners[b], cost)) return;
    change({ laborMarket: { ...board, pact: b } });
  };
  const program = () => {
    const { grant } = office();
    return grant && grant.until > state().cycle ? grant.recipient : null;
  };
  const canFund = () =>
    ready() && office().wins > 0 && !program() && office().grant?.term !== term() && office().treasury >= grantCost;
  const fund = (recipient: Bloc) => {
    if (!canFund() || !disburse(partners[recipient], grantCost)) return;
    relate(recipient, 3);
    change({
      support: poll((b) => Math.min(100, office().support[b] + (b === recipient ? 10 : 0))),
      grant: { recipient, until: state().cycle + grantDuration, term: term() },
    });
  };
  const choices = () => agenda[office().hearing] ?? [];
  const promiseKept = (draft: Code) => {
    const { ticket, promised } = office();
    return !!ticket && draft[pledges[ticket]] >= promised;
  };
  const workforce = () => {
    let count = 0;
    for (const shop of Object.values(state().network.shops)) {
      if (shop.shift !== "owner" && shop.shift !== "machine" && shop.shift !== "vacant") count++;
    }
    return count;
  };
  // Private employers hire first. Each proprietor also takes a mill shift
  // if the mill is still short. Strikers get relief until the next ballot.
  function employment(draft: Code, jobs: number, firms: number) {
    if (!market()) return null;
    const strike = protest();
    const pickets = strike === "labor" ? 3 : 0;
    const shops = 1 + projects("mainStreet") - Number(strike === "mainStreet");
    const mills = 9 + firms + projects("industry") * 2 - (strike === "industry" ? 3 : 0);
    const workers = Math.max(
      jobs,
      12 + draft.immigration * 2 + Math.min(8, Math.floor(residents() / 8)) - projects("mainStreet") - pickets,
    );
    const shopHands = Math.min(shops, workers - jobs);
    const millHands = Math.min(mills, workers - jobs - shopHands);
    const extra = Math.min(shops, mills - millHands);
    const employed = jobs + shopHands + millHands;
    const specialists = Math.min(skills(), employed);
    const relief = workers - employed + pickets;
    const fees = shops + specialists + extra;
    return { workers, employed, shops, extra, mills, filled: millHands + extra, specialists, pickets, relief, fees };
  }
  // Each hearing closes one accounting period and transfers collected taxes once.
  const budget = (draft: Code) => {
    const staff = workforce();
    const jobs = state().company.staff.length + staff;
    const stores = Object.values(state().neighbors.firms).filter((firm) => firm.active).length;
    const shops = otherShops() + Object.keys(state().network.shops).filter((i) => !state().plots[+i].paused).length;
    const labor = employment(draft, jobs + office().publicJobs, stores);
    const available = (id: keyof Accounts, due: number) => Math.min(due, Math.floor(circulation.balance(id)));
    const receipts = {
      bank: available("bank", Math.max(0, Math.floor(state().finance.taxes) - office().collected)),
      households: available(
        "households",
        [7, 10, 14][draft.tax] + (state().academy.mastery.Government === "specialist" ? 8 : 0),
      ),
      industry: available("industry", stores + [0, 4, 7][draft.tax] + (stores + shops) * [0, 1, 3][draft.tax]),
      employers: available("employers", jobs + (labor?.fees ?? 0)),
    };
    const expenses = {
      bank: office().bond ? 2 : 0,
      households: 5 + draft.wages * 2 + draft.immigration * 3 + office().publicJobs * 2 + (labor?.relief ?? 0),
      industry: draft.exchange * 2,
      employers: draft.services * 7,
    };
    const revenue = sum(receipts);
    const costs = sum(expenses);
    const balance = revenue - costs;
    const penalty = net() + balance < 0 ? 2 : 0;
    const legitimacyAfter = poll((b) =>
      clamp(legitimacy(b) - penalty + Number(b === "labor" && office().publicJobs >= 2), 0, 100),
    );
    return { revenue, costs, balance, labor, staff, receipts, expenses, legitimacyAfter };
  };
  const clinicsFunded = () => !office().arrears.employers && (!working() || net() + budget(code()).balance >= 0);
  // Expanding neighborhoods, payrolls and freight traffic change turnout.
  const rollsFor = (staff: number) => ({
    labor: 46 + Math.min(18, staff + Math.floor(residents() / 8) + projects("labor") * 2),
    mainStreet: 34 + Math.min(10, state().company.staff.length * 2) + projects("mainStreet") * 3,
    industry: 20 + Math.min(14, Math.floor(state().metro.exported / 12)) + projects("industry") * 3,
  });
  const turnout = () => rollsFor(workforce());
  const projected = (draft: Code, support: Polls, treasury: number, rolls: Polls, trust: Polls) => {
    const total = blocs.reduce((n, b) => n + rolls[b], 0);
    const approval = blocs.reduce((n, b) => n + support[b] * rolls[b], 0) / total;
    const pledge = promiseKept(draft) ? (state().academy.mastery.Government === "mentor" ? 13 : 7) : -9;
    const deficit = treasury < 0 ? Math.min(24, Math.ceil(-treasury / 3) + 4) : 0;
    const pact = pactPoll(draft);
    const standing = Math.round(blocs.reduce((n, b) => n + (trust[b] - 50) * rolls[b], 0) / (5 * total));
    const votes = clamp(Math.round(approval + pledge + pact + standing - deficit), 0, 100);
    return { votes, deficit, pact, standing };
  };
  const forecast = () => projected(code(), office().support, net(), turnout(), office().legitimacy);
  const preview = (issue: Law | "forum", level: Level) => {
    const forum = issue === "forum";
    const draft = forum ? code() : { ...code(), [issue]: level };
    const delta = poll((b) => (forum ? -2 : leanings[issue][b] * (level - code()[issue])));
    const support = poll((b) => Math.max(0, Math.min(100, office().support[b] + delta[b])));
    const partner = pact();
    const boycott = protest();
    const allies = blocs.filter((b) => (delta[b] > 0 && b !== boycott) || b === partner);
    const obstruction = delta[opposition()] <= -9 && opposition() !== partner ? 1 : 0;
    const price = forum ? 0 : Math.max(0, 2 - allies.length) + obstruction;
    const { balance, staff, legitimacyAfter } = budget(draft);
    const pollResult = projected(draft, support, net() + balance, rollsFor(staff), legitimacyAfter);
    return { draft, support, allies, price, balance, ...pollResult };
  };
  const move = (issue: Law | "forum", level: Level) => {
    if (!ready()) return;
    if (issue !== "forum" && (!choices().some((key) => key === issue) || Math.abs(code()[issue] - level) !== 1)) return;
    const { draft, price, support } = preview(issue, level);
    if (price > office().favor) return;
    if (draft.wages === 2 && circulation.strike() !== null) circulation.update({ strike: null });
    change({
      code: draft,
      last: issue,
      support,
      due: state().cycle + 3,
      favor: issue === "forum" ? Math.min(3, office().favor + 1) : office().favor - price,
      bills: office().bills + Number(issue !== "forum"),
    });
  };
  // The regional industry pool can cover a failed ward in exchange for a
  // new tax regime. Its contribution also pays out any outstanding bond.
  const settlement = () => 12 + office().bond - net();
  const canRestructure = () =>
    enabled() &&
    !office().ticket &&
    office().defeats > 0 &&
    office().votes <= 50 &&
    net() < 0 &&
    circulation.balance("industry") >= settlement();
  const restructure = () =>
    batch(() => {
      const aid = settlement();
      if (!canRestructure() || !circulation.external("industry", "treasury", -aid)) return;
      deposit(aid);
      if (office().bond) disburse("bank", office().bond);
      change({ code: { ...base, tax: 1 }, bond: 0, grant: null });
      relate("industry", -3);
    });
  const baseRating = (): keyof typeof borrowingCost => {
    const due = unpaid();
    const printed = circulation.printed();
    if (due) return due >= 20 || printed >= 160 ? "BB" : "BBB";
    if (net() >= 40 && !printed && office().wins) return "AAA";
    return net() >= 0 && printed < 120 ? "AA" : "A";
  };
  const creditRating = () => {
    const rating = baseRating();
    const upgraded = { BB: "BBB", BBB: "A", A: "AA", AA: "AAA", AAA: "AAA" } as const;
    return state().metro.wonders.reserve ? upgraded[rating] : rating;
  };
  const bondCost = () => borrowingCost[creditRating()] + code().credit * 3;
  const canBond = () =>
    ready() && (office().bond ? office().treasury >= office().bond : circulation.balance("bank") >= 30);
  const bond = () =>
    batch(() => {
      if (!canBond()) return;
      if (office().bond) {
        if (disburse("bank", office().bond)) change({ bond: 0 });
      } else if (circulation.external("bank", "treasury", -30)) {
        const bond = bondCost();
        deposit(30);
        change({ bond });
      }
    });
  const tick = () =>
    batch(() => {
      if (!enabled() || !working() || state().cycle < office().due) return;
      const { receipts, expenses, legitimacyAfter } = budget(code());
      let cash = office().treasury;
      for (const id of payees) {
        if (receipts[id] && circulation.external(id, "treasury", -receipts[id])) cash += receipts[id];
      }
      settle(cash, expenses);
      change({
        legitimacy: legitimacyAfter,
        collected: office().collected + receipts.bank,
        hearing: office().hearing + 1,
        due: 0,
      });
    });
  const election = () => {
    if (!enabled() || !office().ticket || office().hearing !== agenda.length) return;
    const { votes } = forecast();
    const board = market();
    const bloc = pact();
    const kept = pactPoll(code()) > 0;
    const laborMarket = board
      ? {
          projects: bloc && kept ? { ...board.projects, [bloc]: board.projects[bloc] + 1 } : board.projects,
          pact: null,
          last: bloc ? { bloc, kept } : null,
        }
      : votes > 50
        ? newLaborMarket()
        : null;
    const ticket = office().ticket!;
    const bonus = Number(votes > 50 && creditRating() === "AAA");
    change({
      activeCharter: null,
      legitimacy: poll((b) =>
        clamp(
          legitimacy(b) + bonus + (b === ticket ? (votes > 50 ? 2 : -2) : 0) + (b === bloc ? (kept ? 3 : -5) : 0),
          0,
          100,
        ),
      ),
      laborMarket,
      ticket: null,
      hearing: 0,
      votes,
      wins: office().wins + Number(votes > 50),
      defeats: office().defeats + Number(votes <= 50),
    });
  };
  return {
    term,
    unpaid,
    legitimacy,
    relate,
    lobby,
    incumbent,
    canPrint,
    oppositionCost,
    print,
    printed: () => circulation.printed(),
    serviceCost,
    serviceOpen,
    seats,
    served,
    commission,
    canEnroll,
    enroll,
    clinicsFunded,
    canBond,
    settlement,
    opposition,
    promise,
    stand,
    offer,
    sign,
    protest,
    program,
    canFund,
    fund,
    working,
    choices,
    promiseKept,
    budget,
    turnout,
    forecast,
    preview,
    move,
    canRestructure,
    restructure,
    creditRating,
    setPublicJobs,
    passCharter,
    bondCost,
    bond,
    tick,
    election,
    wageFactor: () => {
      const { code, laborMarket } = office();
      return (100 + code.wages * 20 + (laborMarket?.projects.labor ?? 0) * 5) / 100;
    },
    arrivals: () => {
      const { code, laborMarket } = office();
      return [0, 2, 5][code.immigration] + (laborMarket?.projects.mainStreet ?? 0);
    },
    tradeFactor: (buying: boolean) => {
      const { code, laborMarket } = office();
      if (buying) return 1 + code.exchange * 0.1;
      const bonus = (program() === "industry" ? 5 : 0) + (laborMarket?.projects.industry ?? 0) * 3;
      return (100 + code.exchange * 8 + bonus + (office().activeCharter === "tariffShield" ? 8 : 0)) / 100;
    },
  };
}
