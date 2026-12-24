import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { sharedMapView, sharedStatus } from "../src/components/game/sharedMap";
import { Resource } from "../src/economy/inventory";
import { binLimit } from "../src/economy/logistics";
import { newContracts } from "../src/partners/contracts";
import { neighborhood, publicFounder } from "../src/partners/common";
import { createGame } from "../src/routes/game/createGame";

test("the public map renders another founder's streets and workshops without transferring production or control", () => {
  createRoot((dispose) => {
    const local = createGame();
    const peer = createGame();
    for (const g of [local, peer]) {
      g.settings.setSeed(117);
      g.district.found("builder", "Cam");
    }
    const mine = local.district;
    mine.build(275, "mill");
    peer.district.build(276, "clinic");
    peer.district.build(277, "farm");
    peer.district.pave(278);
    peer.district.register("Harper's Corner");
    const company = publicFounder("blue", peer.snapshot(), null, true);
    const book = newContracts();
    const before = structuredClone(mine.state());
    mine.share(neighborhood("red", [company], local.snapshot(), book));
    const view = sharedMapView(mine.state(), [company], book);
    const owner = view.owners.get(276)!;
    expect(owner.label).toBe("Harper's Corner");
    expect(owner.sites).toEqual([276, 277]);
    expect(view.owners.get(278)).toBe(owner);
    expect(view.roads).toEqual([278]);
    expect(view.plots[275].kind).toBe("mill");
    expect(view.plots[277].kind).toBe("farm");
    expect(view.network.shops[276].shift).toBe("owner");
    expect(view.network.shops[277].shift).toBe("vacant");
    expect(sharedStatus(owner, 276)).toBe("waiting");
    expect(sharedStatus(owner, 277)).toBe("waiting");
    expect(mine.isOpen(277)).toBe(false);
    expect(mine.isOpen(278)).toBe(false);
    mine.build(277, "farm");
    mine.pave(278);
    mine.manage(277, "remove");
    expect(mine.state()).toEqual(before);
    expect(sharedMapView(mine.state(), [], null).plots).toBe(mine.state().plots);
    dispose();
  });
});

test("the public map follows the owner's production status through every shift and a blocked delivery", () => {
  createRoot((dispose) => {
    const local = createGame();
    const peer = createGame();
    peer.district.found("builder", "Cam");
    peer.district.build(276, "clinic");
    const state = structuredClone(peer.district.state());
    const shop = state.network.shops[276];
    const compare = () => {
      peer.district.restore(structuredClone(state));
      const founder = publicFounder("blue", peer.snapshot(), null, true);
      const view = sharedMapView(local.district.state(), [founder], null);
      expect(sharedStatus(view.owners.get(276)!, 276)).toBe(peer.district.production(276)!.status);
    };
    shop.input.Food = 2;
    for (const shift of ["vacant", "home", "commute", "working", "return", "owner", "machine"] as const) {
      shop.shift = shift;
      compare();
    }
    shop.output = binLimit;
    compare();
    shop.input.Food = 0;
    compare();
    state.plots[276].paused = true;
    compare();
    dispose();
  });
});

test("a contracted worker has a single commute while cargo from another founder travels alongside", () => {
  createRoot((dispose) => {
    const local = createGame(),
      other = createGame();
    const peer = publicFounder("gold", other.snapshot(), null, false);
    const book = newContracts();
    peer.roads.push(277, 278);
    peer.trips.push({
      kind: "commute",
      path: [278, 277, 276],
      start: 1,
      due: 4,
      good: null,
      units: 1,
      express: false,
      destination: 276,
    });
    book.loads.push({
      deal: 42,
      buyer: "red",
      at: 275,
      trip: {
        kind: "contract",
        path: [276, 275],
        start: 1,
        due: 3,
        good: Resource.Food,
        units: 2,
        express: false,
        destination: 275,
      },
    });
    const view = sharedMapView(local.district.state(), [peer], book);
    expect(view.founders[0].sites).toEqual([277, 278]);
    expect(view.network.trips.map((t) => t.kind)).toEqual(["commute", "contract"]);
    expect(view.network.trips[1].units).toBe(2);
    expect(local.district.state().network.trips).toHaveLength(0);
    dispose();
  });
});
