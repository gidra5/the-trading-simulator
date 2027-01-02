import { BookOpen, Factory, House, Landmark, TrendingUp } from "lucide-solid";
import type { JSX } from "solid-js";
import { products } from "../../economy/auction";
import { houseTarget, signatures } from "../../economy/editions";
import { shopGear } from "../../economy/district";
import { boardDirective } from "../../economy/finance";
import { techs, theories } from "../../economy/knowledge";
import { boroughs, wonders } from "../../economy/metropolis";
import { routines } from "../../economy/routine";
import { t } from "../../i18n/game";
import { ProgressionNode } from "../../progression/data";
import { actor, district, economy } from "../../routes/game/state";
import { Collapse } from "../../ui-kit/Collapse";
import { formatAmount, formatMoney } from "./format";
import "./build-ledger.css";

function Row(props: { label: string; children: JSX.Element }) {
  return (
    <div>
      <dt>{props.label}</dt>
      <dd>{props.children}</dd>
    </div>
  );
}

export function BuildLedger(props: { courses: ProgressionNode[] }) {
  const { state, academy, company } = district;
  const showcased = () => district.fabrication.editions.brand().soldOut.length;
  const home = economy.office.household;
  const none = () => t("common.none");
  const list = (items: string[]) => items.join(" · ") || none();
  const charter = () => {
    const { charter } = state();
    return charter ? t(`city.${charter}`) : none();
  };
  const bill = () => {
    const { activeCharter } = state().council;
    return activeCharter ? t(`council.charter.${activeCharter}`) : none();
  };
  const residence = () => {
    const { house, outfit, improvement } = home.read();
    if (!house) return none();
    const name = t(`house.house.${house}`);
    if (!home.active()) return t("build.inactive", { name });
    return [name, t(`house.outfit.${outfit}`), improvement && t(`house.project.${improvement}`)]
      .filter(Boolean)
      .join(" · ");
  };
  const equipment = () => {
    const plots = Object.values(state().plots);
    return list(
      shopGear.flatMap((id) => {
        const count = plots.filter((p) => p.gear === id).length;
        return count ? [`${t(`bench.${id}`)} ×${count}`] : [];
      }),
    );
  };
  const policies = () =>
    list(
      boroughs.flatMap((id) => {
        const policy = state().metro.ordinances[id];
        return policy
          ? [t("ordinance.current", { borough: t(`borough.${id}`), policy: t(`ordinance.${policy}`) })]
          : [];
      }),
    );
  const projects = () =>
    list(
      wonders.flatMap((id) => {
        const stage = state().metro.wonders[id];
        return stage ? [t("wonder.progress", { name: t(`wonder.${id}`), stage })] : [];
      }),
    );
  const seats = () =>
    list(
      boroughs.flatMap((id) => {
        const directive = boardDirective(state().finance, id);
        return directive ? [`${t(`borough.${id}`)} · ${t(`bank.directive.${directive}`)}`] : [];
      }),
    );
  const unlocks = ["automation", "robotics", "coldStorage", "containers", "trucking"] as const;
  return (
    <Collapse
      class="build-ledger"
      title={
        <strong>
          <BookOpen size={18} />
          {t("build.title")}
        </strong>
      }
    >
      <div class="build-groups">
        <section>
          <h2>
            <Landmark size={17} />
            {t("build.standing")}
          </h2>
          <dl>
            <Row label={t("build.charter")}>{charter()}</Row>
            <Row label={t("council.rating")}>{t(`council.rating.${district.council.creditRating()}`)}</Row>
            <Row label={t("build.bill")}>{bill()}</Row>
            <Row label={t("ordinance.title")}>{policies()}</Row>
            <Row label={t("wonder.title")}>{projects()}</Row>
            <Row label={t("work.stamps")}>{state().work.honors.length}</Row>
          </dl>
        </section>
        <section>
          <h2>
            <House size={17} />
            {t("build.personal")}
          </h2>
          <dl>
            <Row label={t("crest.title")}>{list(district.crests().map((id) => t(`crest.${id}`)))}</Row>
            <Row label={t("build.home")}>{residence()}</Row>
            <Row label={t("build.handwork")}>
              {t("build.efficiency", { rate: economy.pay(), amount: formatMoney(economy.office.pay("papers")) })}
            </Row>
            <Row label={t("build.routines")}>
              {routines.filter(economy.routines.available).length} / {routines.length}
            </Row>
          </dl>
        </section>
        <section>
          <h2>
            <Factory size={17} />
            {t("build.industry")}
          </h2>
          <dl>
            <Row label={t("build.tech")}>
              {academy().tech.length} / {techs.length}
            </Row>
            <Row label={t("school.tree.science")}>
              {academy().theories.length} / {theories.length}
            </Row>
            <Row label={t("build.unlocks")}>
              {list(unlocks.filter(district.applies).map((id) => t(`school.tech.${id}`)))}
            </Row>
            <Row label={t("build.gear")}>{equipment()}</Row>
            <Row label={t("build.lines")}>{state().network.lines.filter((line) => line.express).length}</Row>
            <Row label={t("firm.benefits")}>{list(company().benefits.map((id) => t(`firm.benefit.${id}`)))}</Row>
            <Row label={t("firm.sharing")}>{t(`firm.share.${company().profitShare}`)}</Row>
          </dl>
        </section>
        <section>
          <h2>
            <TrendingUp size={17} />
            {t("build.markets")}
          </h2>
          <dl>
            <Row label={t("hall.patronage")}>
              {district.auction.patronage() === products.length
                ? t("hall.bonus")
                : t("hall.progress", { count: district.auction.patronage(), total: products.length })}
            </Row>
            <Row label={t("editions.showcase")}>
              {t("editions.progress", { count: showcased(), total: signatures.length })}
              {showcased() >= houseTarget && " · " + t("editions.house")}
            </Row>
            <Row label={t("build.seats")}>{seats()}</Row>
            <Row label={t("build.licenses")}>{Object.keys(academy().licenses).length}</Row>
            <Row label={t("build.orders")}>
              {actor.account.capacity() === Infinity ? "∞" : formatAmount(actor.account.capacity())}
            </Row>
            <Row label={t("build.courses")}>
              {list(
                [ProgressionNode.Trading, ...props.courses]
                  .filter(actor.progression.isComplete)
                  .map((id) => t(`progression.node.title.${id}`)),
              )}
            </Row>
          </dl>
        </section>
      </div>
    </Collapse>
  );
}
