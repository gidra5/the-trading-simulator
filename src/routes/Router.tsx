import { lazy, Suspense } from "solid-js";
import { Feedback } from "../components/game/Feedback";
import { t } from "../i18n/game";
import { CityPoster, Skyline } from "../ui-kit/CityPoster";
import GamePage from "./GamePage";

const SimulationPage = lazy(() => import("./SimulationPage"));
const UiKitPage = lazy(() => import("./UiKitPage"));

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
      return <GamePage />;
    case "/simulation":
      return (
        <Suspense>
          <SimulationPage />
        </Suspense>
      );
    case "/ui-kit":
      return (
        <Suspense>
          <UiKitPage />
        </Suspense>
      );
    case "/game":
    default:
      return <GamePage />;
  }
}
