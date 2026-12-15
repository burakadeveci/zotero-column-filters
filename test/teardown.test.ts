import { assert } from "chai";
import { config } from "../package.json";

// Runs last (files run alphabetically): it shuts the plugin down.
describe("shutdown", function () {
  it("removes its UI and restores Zotero's search functions", async function () {
    const doc = Zotero.getMainWindow().document;
    const proto = (Zotero as any).CollectionTreeRow.prototype;
    assert.exists(doc.querySelector(".cf-header-button"), "buttons before");

    // @ts-expect-error - Plugin instance is not typed
    await Zotero[config.addonInstance].hooks.onShutdown();

    // Zotero's own getSearchResults builds the temp table; our wrapper doesn't
    assert.include(proto.getSearchResults.toString(), "idsToTempTable");
    assert.notExists(doc.querySelector(".cf-header-button"));
    assert.notExists(doc.getElementById(`${config.addonRef}-panel`));
  });
});
