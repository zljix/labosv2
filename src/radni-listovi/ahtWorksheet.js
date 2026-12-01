export const ahtConditions = [
  { temperature: 24, humidity: 50 },
  { temperature: 24, humidity: 70 }
];
export const ahtDurations = [2400, 4800];
export const ahtCriteria = [
  { id: "mjerenje-a", description: "Na 0x38 o\u010Ditaj 24 \xB0C i 50 % relativne vlage.", maxPoints: 2 },
  {
    id: "mjerenje-b",
    description: "Pri istoj temperaturi o\u010Ditaj novu vrijednost od 70 % relativne vlage.",
    maxPoints: 2
  },
  {
    id: "kriva-adresa",
    description: "Nakon mjerenja B provjeri praznu adresu 0x39 i na NACK odgovori serijskim ispisom 0x39: NACK.",
    maxPoints: 3
  },
  {
    id: "povrat",
    description: "Nakon NACK-a pokreni novu pretvorbu na 0x38 i ponovno o\u010Ditaj uvjete B.",
    maxPoints: 3
  }
];
export function ahtScores(e) {
  const passed = [!!e.a, !!e.b, e.messageMs !== void 0, !!e.recovery];
  return ahtCriteria.map((c, i) => ({ ...c, passed: passed[i], points: passed[i] ? c.maxPoints : 0 }));
}
export function trackAht(id) {
  const evidence = {};
  let lastTime = -1;
  let triggerMs;
  let frameMs = 0;
  let lastDenied = -Infinity;
  let lineBuffer2 = "";
  function consoleChunk(text3) {
    if (evidence.messageMs !== void 0) return false;
    const lines = (lineBuffer2 + text3).split("\n");
    lineBuffer2 = lines.pop().slice(-100);
    if (frameMs >= lastDenied && frameMs - lastDenied <= 500 && lines.some((line3) => /^0x39:\s*NACK$/i.test(line3.trim()))) {
      evidence.messageMs = frameMs;
      return true;
    }
    return false;
  }
  return {
    evidence,
    consoleChunk,
    observe(frame) {
      frameMs = frame.timeMs;
      if (evidence.recovery && evidence.messageMs !== void 0) return false;
      let changed = false;
      for (const row of frame.i2cTrace) {
        if (row.timeMs <= lastTime) continue;
        lastTime = row.timeMs;
        if (!frame.sensors[id]?.powered) {
          triggerMs = void 0;
          continue;
        }
        if (row.address === 57 && row.operation === "W" && row.length === 0 && row.result.startsWith("NACK") && evidence.b) {
          lastDenied = row.timeMs;
          if (evidence.nackMs === void 0) {
            evidence.nackMs = row.timeMs;
            triggerMs = void 0;
            changed = true;
          }
          continue;
        }
        if (row.address !== 56 || row.result !== "ACK") continue;
        const bytes = row.bytes;
        if (row.operation === "W" && bytes.length === 3 && bytes[0] === 172 && bytes[1] === 51 && bytes[2] === 0) {
          triggerMs = row.timeMs;
          continue;
        }
        if (triggerMs === void 0 || row.operation !== "R" || row.length !== 6 || bytes.length !== 6 || (bytes[0] & 136) !== 8)
          continue;
        const startedAt = triggerMs;
        triggerMs = void 0;
        const humidity = (bytes[1] << 12 | bytes[2] << 4 | bytes[3] >> 4) * 100 / 1048576;
        const temperature = ((bytes[3] & 15) << 16 | bytes[4] << 8 | bytes[5]) * 200 / 1048576 - 50;
        const key = !evidence.a ? "a" : !evidence.b ? "b" : evidence.nackMs !== void 0 && !evidence.recovery ? "recovery" : void 0;
        if (!key) continue;
        const expected = ahtConditions[key === "a" ? 0 : 1];
        if (Math.abs(humidity - expected.humidity) > 0.1 || Math.abs(temperature - expected.temperature) > 0.1)
          continue;
        evidence[key] = {
          triggerMs: startedAt,
          timeMs: row.timeMs,
          temperature,
          humidity,
          bytes: [...bytes]
        };
        changed = true;
        if (key === "recovery") break;
      }
      return changed;
    }
  };
}
