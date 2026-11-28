#pragma once
// Prilagodnik za virtualnu uslugu. Program za školsku postaju koristi Wi-Fi i HTTP.
extern "C" int lab_http_state(int, int, int, int, int, int, int, int);
extern "C" int lab_http_poll();
extern "C" int lab_http_boot(int dio);

enum Radnja { BEZ_NAREDBE, OPEN, CLOSE, AUTO };
struct Poruka { int id; Radnja radnja; };

const char *oznakaPokretanja() {
  static char oznaka[17] = {};
  const char znakovi[] = "0123456789abcdef";
  for (int dio = 0; dio < 4; ++dio) {
    unsigned vrijednost = lab_http_boot(dio);
    for (int i = 3; i >= 0; --i) {
      oznaka[4 * dio + i] = znakovi[vrijednost & 15];
      vrijednost >>= 4;
    }
  }
  return oznaka;
}

bool posaljiStanje(int seq, int vrijeme, float t, Radnja nacin, bool otvoren, Poruka ack, bool prihvacena) {
  int temperatura = isnan(t) ? -1000000 : (int)round(t * 1000);
  return lab_http_state(seq, vrijeme, temperatura, nacin != AUTO, otvoren, ack.id, ack.radnja, prihvacena) >= 0;
}

Poruka preuzmiNaredbu() {
  int odgovor = lab_http_poll();
  if (odgovor <= 0) return {0, BEZ_NAREDBE};
  return {odgovor / 4, (Radnja)(odgovor % 4)};
}
