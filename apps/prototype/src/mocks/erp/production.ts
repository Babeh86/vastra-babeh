/**
 * Seed Production (008): Work Order dikerjakan dari Order Request PPIC + status mesin.
 * Merujuk mesin & user master nyata; nomor WO melanjutkan seed PPIC.
 */
import { faker } from "@faker-js/faker/locale/id_ID";
import { machines } from "../master/machines.mock";
import { buildPpicSeed, type ErpPpicSeed } from "./ppic";
import type {
  MachineStatus,
  ProductionOperation,
  ProductionWorkOrder,
} from "@/features/production/production.api";

export type ErpProductionSeed = { workOrders: ProductionWorkOrder[]; machines: MachineStatus[] };

export function buildProductionSeed(ppic: ErpPpicSeed = buildPpicSeed()): ErpProductionSeed {
  faker.seed(801);
  const machineList = machines.all();
  const source = ppic.workOrders.filter((w) => w.status !== "created");

  const workOrders: ProductionWorkOrder[] = source.map((w, i) => {
    const req = ppic.requests.find((r) => r.id === w.orderRequestId)!;
    const ops: ProductionOperation[] = req.routing
      .slice(0, faker.number.int({ min: 3, max: 5 }))
      .map((op, oi) => {
        const machine =
          machineList.find((m) => m.name === op.machineName) ??
          machineList[oi % machineList.length]!;
        let status: ProductionOperation["status"] = "pending";
        let good = "0";
        let reject = "0";
        if (w.status === "in_progress") {
          status = oi === 0 ? "running" : "pending";
          good = oi === 0 ? String(Math.max(0, Math.floor(Number(w.qty) / 2))) : "0";
        } else if (w.status === "done" || w.status === "closed") {
          status = "done";
          good = w.qty;
          reject = faker.datatype.boolean({ probability: 0.25 }) ? "1" : "0";
        }
        return {
          id: `pop-${i}-${oi}`,
          seq: op.seq,
          name: op.name,
          machineId: machine.id,
          machineName: machine.name,
          status,
          qtyIn: w.qty,
          qtyGood: good,
          qtyReject: reject,
          operators: op.operators,
        };
      });
    const status: ProductionWorkOrder["status"] =
      w.status === "closed" || w.status === "done"
        ? "done"
        : w.status === "in_progress"
          ? "in_progress"
          : "released";
    return {
      id: `pwo-${i + 1}`,
      number: w.number,
      orderNumber: req.number,
      customerName: req.customerName,
      subAssembly: w.subAssembly,
      qtyTarget: w.qty,
      qtyGood: status === "done" ? w.qty : w.qtyDone,
      qtyReject: ops.reduce((n, o) => n + Number(o.qtyReject), 0).toString(),
      status,
      dueDate: w.planFinish,
      operations: ops,
    };
  });

  // Status mesin: turunan dari operasi yang berjalan.
  const runningByMachine = new Map<string, { wo: string; op: string }>();
  for (const w of workOrders)
    for (const o of w.operations)
      if (o.status === "running") runningByMachine.set(o.machineId, { wo: w.number, op: o.name });

  const machinesStatus: MachineStatus[] = machineList.map((m, i) => {
    const running = runningByMachine.get(m.id);
    if (running)
      return {
        id: m.id,
        name: m.name,
        state: "running",
        woNumber: running.wo,
        operationName: running.op,
        since: new Date(Date.now() - (i + 1) * 3_600_000).toISOString(),
      };
    if (i === 3)
      return {
        id: m.id,
        name: m.name,
        state: "down",
        downtimeReason: faker.helpers.arrayElement([
          "Menunggu material",
          "Mesin rusak",
          "Perawatan terjadwal",
        ]),
        since: new Date(Date.now() - 2 * 3_600_000).toISOString(),
      };
    return { id: m.id, name: m.name, state: "idle" };
  });

  return { workOrders, machines: machinesStatus };
}
