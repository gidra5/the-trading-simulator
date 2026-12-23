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
export const newCouncil = () => ({
  laborMarket: null as LaborMarket | null,
  grant: null as { recipient: Bloc; until: number; term: number } | null,
  code: { ...base },
  treasury: 24,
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
  [0, 33, 36, 39].includes(c.bond) &&
  Number.isSafeInteger(c.treasury) &&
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
) {
  const office = () => state().council;
  const code = () => office().code;
  const change = (patch: Partial<Council>) => write({ ...office(), ...patch });
  const term = () => office().wins + office().defeats + 1;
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
    if (reason) return;
    change({ treasury: office().treasury - cost, laborMarket: { ...board, pact: b } });
  };
  const program = () => {
    const { grant } = office();
    return grant && grant.until > state().cycle ? grant.recipient : null;
  };
  const canFund = () =>
    ready() && office().wins > 0 && !program() && office().grant?.term !== term() && office().treasury >= grantCost;
  const fund = (recipient: Bloc) => {
    if (!canFund()) return;
    change({
      treasury: office().treasury - grantCost,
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
    const labor = employment(draft, jobs, stores);
    const receipts = Math.floor(state().finance.taxes) - office().collected;
    const revenue =
      7 +
      (state().academy.mastery.Government === "specialist" ? 4 : 0) +
      stores +
      jobs +
      draft.tax * 7 +
      receipts +
      (labor?.fees ?? 0);
    const costs =
      5 +
      draft.wages * 2 +
      draft.immigration * 3 +
      draft.services * 7 +
      draft.exchange * 2 +
      (office().bond ? 2 : 0) +
      (labor?.relief ?? 0);
    return { revenue, costs, balance: revenue - costs, labor, staff };
  };
  // Expanding neighborhoods, payrolls and freight traffic change turnout.
  const rollsFor = (staff: number) => ({
    labor: 46 + Math.min(18, staff + Math.floor(residents() / 8) + projects("labor") * 2),
    mainStreet: 34 + Math.min(10, state().company.staff.length * 2) + projects("mainStreet") * 3,
    industry: 20 + Math.min(14, Math.floor(state().metro.exported / 12)) + projects("industry") * 3,
  });
  const turnout = () => rollsFor(workforce());
  const projected = (draft: Code, support: Polls, treasury: number, rolls: Polls) => {
    const total = blocs.reduce((n, b) => n + rolls[b], 0);
    const approval = blocs.reduce((n, b) => n + support[b] * rolls[b], 0) / total;
    const pledge = promiseKept(draft) ? (state().academy.mastery.Government === "mentor" ? 13 : 7) : -9;
    const deficit = treasury < 0 ? Math.min(24, Math.ceil(-treasury / 3) + 4) : 0;
    const pact = pactPoll(draft);
    const votes = Math.max(0, Math.min(100, Math.round(approval + pledge + pact - deficit)));
    return { votes, deficit, pact };
  };
  const forecast = () => projected(code(), office().support, office().treasury, turnout());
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
    const { balance, staff } = budget(draft);
    const pollResult = projected(draft, support, office().treasury + balance, rollsFor(staff));
    return { draft, support, allies, price, balance, ...pollResult };
  };
  const move = (issue: Law | "forum", level: Level) => {
    if (!ready()) return;
    if (issue !== "forum" && (!choices().some((key) => key === issue) || Math.abs(code()[issue] - level) !== 1)) return;
    const { draft, price, support } = preview(issue, level);
    if (price > office().favor) return;
    change({
      code: draft,
      last: issue,
      support,
      due: state().cycle + 3,
      favor: issue === "forum" ? Math.min(3, office().favor + 1) : office().favor - price,
      bills: office().bills + Number(issue !== "forum"),
    });
  };
  // An insolvent ward can accept a state settlement after losing a ballot.
  // Existing personal loans and savings bonds keep their original terms.
  const canRestructure = () =>
    enabled() && !office().ticket && office().defeats > 0 && office().votes <= 50 && office().treasury < 0;
  const restructure = () => {
    if (!canRestructure()) return;
    change({ code: { ...base, tax: 1 }, treasury: 12, bond: 0, grant: null });
  };
  const bondCost = () => 33 + code().credit * 3;
  const bond = () => {
    if (!ready()) return;
    const { bond, treasury } = office();
    if (bond && treasury < bond) return;
    change({ bond: bond ? 0 : bondCost(), treasury: bond ? treasury - bond : treasury + 30 });
  };
  const tick = () => {
    if (!enabled() || !working() || state().cycle < office().due) return;
    const { balance } = budget(code());
    change({
      treasury: office().treasury + balance,
      collected: Math.floor(state().finance.taxes),
      hearing: office().hearing + 1,
      due: 0,
    });
  };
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
    change({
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
      return (100 + code.exchange * 8 + bonus) / 100;
    },
  };
}
