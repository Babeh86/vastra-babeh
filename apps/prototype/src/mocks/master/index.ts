/** Urutan import = urutan seed: referensi & cabang dulu, karena part/mesin/user merujuknya. */
import { referenceHandlers } from "./references.mock";
import { branchHandlers } from "./branches.mock";
import { partnerHandlers } from "./partners.mock";
import { partHandlers } from "./parts.mock";
import { machineHandlers } from "./machines.mock";
import { userHandlers } from "./users.mock";

export function masterHandlers(base: string) {
  return [
    ...referenceHandlers(base),
    ...branchHandlers(base),
    ...partnerHandlers(base),
    ...partHandlers(base),
    ...machineHandlers(base),
    ...userHandlers(base),
  ];
}
