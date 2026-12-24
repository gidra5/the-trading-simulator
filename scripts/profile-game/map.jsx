import { render } from "solid-js/web";
import { createGame } from "../../src/routes/game/createGame";
import { CityMap } from "../../src/ui-kit/CityMap";

render(() => {
  const game = createGame();
  const state = game.district.state;
  const save = structuredClone(game.snapshot());
  save.district.plots = Object.fromEntries(
    [274, 275, 276, 277, 278, 250, 251, 252, 253, 254].map((i) => [
      i,
      { kind: "farm", level: 1, paused: false, paid: 0 },
    ]),
  );
  save.district.network.sites = [{ i: 302, firm: "riverside", kind: "clinic" }];
  game.restore(structuredClone(save));
  const nodes = () => [...document.querySelectorAll("g.construction,g.firm-site")];
  window.measure = () => {
    let removed = 0,
      added = 0;
    const count = nodes().length;
    for (let j = 0; j < 20; j++) {
      const old = nodes();
      game.restore(structuredClone(save));
      const next = nodes();
      removed += old.filter((n) => !n.isConnected).length;
      added += next.filter((n) => !old.includes(n)).length;
    }
    save.district.plots[274].level = 2;
    game.restore(structuredClone(save));
    return { count, removed, added, upgraded: !!document.querySelector('.plot-building[href*="farm2"]') };
  };
  return (
    <CityMap
      network={state().network}
      owners={new Map()}
      focus={{ i: 276 }}
      onCenter={() => {}}
      progress={0}
      publicWorks={state().company.wins}
      seed={117}
      roads={[]}
      blueprint={new Map([[298, "mill"]])}
      borough="riverside"
      cycle={12}
      residents={80}
      plots={state().plots}
      stages={{ riverside: 2, foundry: 1, uptown: 3, heights: 0 }}
      open={state().metro.open}
      deliveries={5}
      selected={274}
      onSelect={() => {}}
      paused={true}
      preview={null}
      isOpen={() => true}
      status={() => "running"}
    />
  );
}, document.querySelector("main"));
