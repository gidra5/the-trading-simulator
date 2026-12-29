import { online } from "../../partners/online";
import { buildingSkills } from "../../progression/actions";
import { careerPaths, ProgressionNode } from "../../progression/data";
import type { createJobs } from "../../economy/jobs";
import { challenges } from "../../economy/campaign";
import { thresholds } from "../../economy/knowledge";
import { boroughs, levelOf } from "../../economy/metropolis";
import { createEffect, createSignal, on, onCleanup } from "solid-js";
import { buildings, plans, stages } from "../../economy/district";
import { t } from "../../i18n/game";
import { actor, district, market, settings } from "../../routes/game/state";
import { gameSaves } from "../../routes/game/saves";
import { Notice } from "../../ui-kit/Notice";
import { formatNumber } from "../../utils";
import { digits, formatMoney } from "./format";

type NewsProps = { pay: number; office: ReturnType<typeof createJobs> };

export function createCityNews(props: NewsProps) {
  const trained = actor.progression.isComplete;
  const [message, setMessage] = createSignal("");
  let timeout: number;
  const announce = (text: string) => {
    window.clearTimeout(timeout);
    setMessage(text);
    timeout = window.setTimeout(() => setMessage(""), 3800);
  };
  onCleanup(() => window.clearTimeout(timeout));

  createEffect(
    on(
      actor.progression.completed,
      (value, previous) => {
        if (!previous?.size || gameSaves.busy()) return;
        if (value.size < previous.size) return announce("");
        if (value.size === previous.size) return;
        const learned = [...value].filter((node) => !previous.has(node));
        announce(
          t("opening.learned", { title: learned.map((node) => t(`progression.node.title.${node}`)).join(" · ") }),
        );
      },
      { defer: true },
    ),
  );
  createEffect(
    on(online.error, (problem) => {
      if (problem && (online.seat() || problem === "missing")) announce(t(`partners.error.${problem}`));
    }),
  );
  createEffect(
    on(online.peers, (people, last) => {
      if (!online.seat() || !last) return;
      const visitor = people.find((p) => p.online && !last.some((old) => old.seat === p.seat && old.online));
      if (visitor) announce(t("partners.arrival", { name: visitor.name }));
    }),
  );
  createEffect(
    on(
      () => (online.seat() ? online.contracts() : null),
      (book, last) => {
        const me = online.seat();
        if (!book || !last || !me) return;
        const receipt = book.history.find(
          (r) =>
            (r.side === "venture" || r.author === me || r.other === me) &&
            !last.history.some((prev) => prev.id === r.id),
        );
        if (receipt?.side === "venture")
          return announce(t("venture.complete", { name: t(`venture.${receipt.project}`) }));
        if (receipt)
          return announce(
            t("partners.settled", {
              status: t(`deals.outcome.${receipt.outcome}`),
              amount: formatMoney(receipt.paid / 100),
            }),
          );
        for (const job of book.offers) {
          const old = last.offers.find((o) => o.id === job.id);
          if (job.author === me && job.bids.length > (old?.bids.length ?? 0)) return announce(t("partners.bid"));
          if (job.other && !old?.other && (job.author === me || job.other === me))
            return announce(t("partners.started"));
          if (
            job.author !== me &&
            !old &&
            !job.other &&
            trained(ProgressionNode.Neighbors) &&
            (job.side !== "hire" || trained(ProgressionNode.Handwork))
          ) {
            const name = online.peers().find((p) => p.seat === job.author)?.name ?? t(`partners.seat.${job.author}`);
            return announce(t(`partners.offer.${job.side}`, { name, good: t(`resource.${job.good}`) }));
          }
        }
      },
    ),
  );
  createEffect(
    on(
      () => (trained(ProgressionNode.Negotiation) ? careerPaths.filter(props.office.invited) : []),
      (current, previous) => {
        if (!previous || gameSaves.busy()) return;
        const path = current.find((id) => !previous.includes(id));
        if (path) announce(t("mail.received", { name: t(`mail.from.${path}`) }));
        else if (
          previous.some(
            (id) => !current.includes(id) && message() === t("mail.received", { name: t(`mail.from.${id}`) }),
          )
        )
          announce("");
      },
    ),
  );
  createEffect(
    on(
      () =>
        trained(ProgressionNode.Honors)
          ? careerPaths.filter((id) => trained(id) && props.office.earned[id]() >= props.office.targets[id])
          : [],
      (current, previous) => {
        if (!previous || gameSaves.busy()) return;
        const path = current.find((id) => !previous.includes(id) && !district.state().work.honors.includes(id));
        if (path) announce(t("work.won", { title: t(`progression.node.title.${path}`) }));
      },
    ),
  );
  createEffect(
    on(
      () => props.pay,
      (pay) => {
        if (pay === 50) announce(t("city.halfPay"));
        else if (message() === t("city.halfPay")) announce("");
      },
      { defer: true },
    ),
  );
  createEffect(
    on(district.state, (s, prev) => {
      if (!prev || gameSaves.busy() || prev.legacy !== s.legacy || prev.cycle > s.cycle) return announce("");
      const challenge = challenges[s.campaign.mode];
      if (challenge && !prev.campaign.finish && !online.seat()) {
        if (s.campaign.finish)
          return announce(t("home.won", { cycles: s.campaign.finish, prize: formatMoney(challenge.prize) }));
        if (prev.cycle < challenge.cycles && s.cycle === challenge.cycles) return announce(t("home.lastChance"));
        if (prev.cycle === challenge.cycles && s.cycle > challenge.cycles)
          return announce(t("home.lost", { prize: formatMoney(challenge.prize) }));
      }
      if (
        s.civicEvent.active &&
        !prev.civicEvent.active &&
        trained(ProgressionNode.Entrepreneur) &&
        trained(ProgressionNode.Crisis)
      )
        return announce(t("civic.alert", { title: t(`civic.${s.civicEvent.active}`) }));
      if (!s.civicEvent.active && prev.civicEvent.active) return announce("");
      const story = s.work.story,
        last = prev.work.story;
      if (story.briefing && !last.briefing && trained(ProgressionNode.Story)) return announce(t("night.arrival"));
      if (story.misses > last.misses) return announce(t("night.missed"));
      if (story.active?.secured && !last.active?.secured && props.office.story.canSignOff())
        return announce(t("night.earned"));
      if (story.finished.length > last.finished.length && message() === t("night.earned")) return announce("");
      const goal = prev.academy.plan.at(-1);
      if (goal && !s.academy.plan.length && s.academy.tech.includes(goal))
        return announce(t("school.completed", { name: t(`school.tech.${goal}`) }));
      if (s.league.round > prev.league.round) return announce(t("fair.gold"));
      if (s.league.misses > prev.league.misses) return announce(t("fair.miss"));
      if (s.company.strikes > prev.company.strikes) return announce(t("firm.quit"));
      if (s.company.failed > prev.company.failed) return announce(t("firm.lost"));
      if (prev.company.project && s.company.wins[prev.company.project] > prev.company.wins[prev.company.project])
        return announce(
          t("firm.built", { name: t(`firm.job.${prev.company.project}`), amount: formatMoney(s.company.payment) }),
        );
      if (s.metro.open.length > prev.metro.open.length) {
        const opened = s.metro.open.find((b) => !prev.metro.open.includes(b)) ?? s.metro.current;
        return announce(t("borough.welcome", { name: t(`borough.${opened}`) }));
      }
      const advanced = boroughs.find((b) => b !== "riverside" && levelOf(s, b) > levelOf(prev, b));
      if (advanced)
        return announce(t("borough.project", { name: t(`borough.landmark.${advanced}`), stage: levelOf(s, advanced) }));
      if (
        trained(ProgressionNode.Scholarships) &&
        thresholds.some((amount) => s.earned >= amount && prev.earned < amount)
      )
        return announce(t("school.notice"));
      if (s.stage > prev.stage && s.stage < stages.length) return announce(t("city.floorBuilt"));
      if (s.deliveries > prev.deliveries) {
        const unlock = buildings
          .filter((kind) => plans[kind].unlock === s.deliveries && trained(buildingSkills[kind]))
          .map((kind) => t(`building.${kind}`))
          .join(" · ");
        const order = s.ledger.find((entry) => entry.kind === "order");
        if (order && (unlock || s.ledger[0] === order))
          announce(
            t("city.receipt", { amount: formatMoney(order.amount) }) +
              (unlock ? " · " + t("city.unlock", { name: unlock }) : ""),
          );
      }
    }),
  );
  createEffect(
    on(
      [market.midPrice, settings.priceAlerts],
      ([mid]) => {
        if (gameSaves.busy() || !trained(ProgressionNode.PriceAlerts)) return;
        const crossed = settings.checkPriceAlerts(mid);
        if (crossed.length)
          announce(
            crossed
              .map(({ direction, price }) =>
                t(`exchange.alert.triggered.${direction}`, { price: formatNumber(price, digits) }),
              )
              .join(" · "),
          );
      },
      { defer: true },
    ),
  );
  return message;
}

export function CityNews(props: NewsProps) {
  const message = createCityNews(props);
  return (
    <div class="city-news">
      <Notice message={message()} />
    </div>
  );
}
