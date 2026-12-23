import PartnersPage from "../partners/PartnersPage";
import { Feedback } from "../components/game/Feedback";
import { t } from "../i18n/game";
import { CityPoster, Skyline } from "../ui-kit/CityPoster";
import GamePage from "./GamePage";

import SimulationPage from "./SimulationPage";
import UiKitPage from "./UiKitPage";

export default function Router() {
  // An offline player may already have the browser game open. The inbox
  // must not open another copy of that player's save or write on pagehide.
  if (location.pathname === "/game" && location.hash === "#feedback") {
    return (
      <main class="game-title">
        <CityPoster>
          <div class="feedback-landing">
            <div class="brass-rule">
              <Skyline />
            </div>
            <h1>{t("app.title")}</h1>
            <p>{t("feedback.return")}</p>
            <Feedback onOpenChange={null} />
          </div>
        </CityPoster>
      </main>
    );
  }
  switch (window.location.pathname) {
    case "/partners":
      return <PartnersPage />;
    case "/simulation":
      return <SimulationPage />;
    case "/ui-kit":
      return <UiKitPage />;
    case "/game":
    default:
      return <GamePage />;
  }
}
