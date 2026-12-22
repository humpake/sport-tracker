import { start } from "./app.js";
import { toast } from "./ui.js";

start({ storage: localStorage });

// Ask the browser not to clear the data when the phone runs low on space.
navigator.storage?.persist?.();

if ("serviceWorker" in navigator) {
  const hadWorker = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.register("sw.js");
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (hadWorker) toast("The app was updated", { label: "Reload", run: () => location.reload(), stay: true });
  });
}
