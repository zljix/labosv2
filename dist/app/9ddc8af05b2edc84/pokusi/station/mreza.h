#pragma once
// Prilagodnik virtualnog brokera. Pločica prima poruke na iot/u07/command.
extern "C" int lab_station_source();
extern "C" int lab_station_subscribe();
extern "C" int lab_station_local(int, int, int, int, int, int, int, int);
extern "C" int lab_station_telemetry(int, int, int, int, int, int, int, int);
extern "C" int lab_station_lease(int, int, int);
extern "C" int lab_station_probe(int);
extern "C" int lab_station_read();
extern "C" int lab_station_field(int);
extern "C" int lab_station_result(int, int, int, int);
enum Radnja { NEMA, OPEN, CLOSE, AUTO, FLY };
enum Vrsta { LEASE_ACK = 1, PROBE_REPLY, COMMAND };
const char* naziv(int radnja) {
  if (radnja == OPEN) return "OPEN";
  if (radnja == CLOSE) return "CLOSE";
  if (radnja == AUTO) return "AUTO";
  return "FLY";
}
