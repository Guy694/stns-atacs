import { loadTs } from "./tests/helpers/load-ts.mjs";
import fs from "node:fs";
const cp = loadTs("lib/computer-procurement.ts");
const rp = loadTs("lib/computer-procurement-report.ts");
const h = (o={}) => JSON.stringify({ volumes:[{mount:"C:",totalGb:465,freeGb:200,isSystem:true}], physicalDisks:[{model:"WDC",mediaType:"HDD",healthStatus:"Healthy"}], antivirus:[], memoryTotalMb:4096, memoryAvailableMb:1000, ...o });
const d = (id, cpu, os, extra={}) => ({ id, hostname:`PC-${id}`, facilityName: id%2?"รพ.สต.บ้านควน":"สสอ.เมือง", cpuModel:cpu, manufacturerBrand:"Dell", manufacturerModel:"OptiPlex", operatingSystem:os, ramMb:4096, agentVersion:"2.3.0", serialNumber:"S", diskTotalGb:465, diskFreeGb:200, lastSeenAt:"2026-11-25 09:00:00", healthJson:h(), linkedAssetId:null, isActive:true, ...extra });
const r = cp.buildComputerProcurementReport([d(1,"Intel(R) Core(TM) i5-4590","Microsoft Windows 10 Pro"), d(2,"Intel(R) Core(TM) i5-10400","Microsoft Windows 10 Pro"), d(3,"Intel(R) Core(TM) i7-12700","Microsoft Windows 11 Pro",{ramMb:16384,healthJson:h({memoryTotalMb:16384,physicalDisks:[{model:"NVMe",mediaType:"SSD"}]})})], new Map(), new Map(), "2026-11-25");
fs.writeFileSync(process.argv[2], rp.buildComputerProcurementWorkbook(r.items, r.reasonCounts, { scopeLabel:"ตัวอย่าง", fiscalYear:2570, printedBy:"ทดสอบ" }));
console.log(r.counts, r.items.map(i=>[i.device.hostname,i.decision,cp.upgradeAdvice(i)]));
