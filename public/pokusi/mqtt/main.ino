#include "ulazi.h"
#include "ventil.h"
#include "mreza.h"

const unsigned long INTERVAL_MS = 2000, ROK_NADZORA_MS = 6000;
const bool SERVO_OMOGUCEN = false;
const float ALARM_UKLJUCI_C = 30.0, ALARM_ISKLJUCI_C = 28.0;
int nacin = AUTO, sesija = 1, zadnjiId = 0, seq = 0;
bool automatski = false, alarm = false, online = false;
float t = NAN, zadnjiValjani = NAN;
int brojValjanog = 0;
unsigned long vrijemeValjanog = 0;
unsigned long zadnjiOdgovor = 0, prethodnoMjerenje = 0;
struct Izazov { int broj, sesija; unsigned long vrijeme; };
Izazov izazovi[8] = {};

bool izlazi() {
  bool otvoren = !isnan(t) && (nacin == AUTO ? automatski : nacin == OPEN);
  digitalWrite(21, otvoren);
  digitalWrite(47, isnan(t) ? (millis() / 250) % 2 : alarm);
  if (SERVO_OMOGUCEN) ledcWrite(14, otvoren ? 1638 : 819);
  return otvoren;
}

void setup() {
  Serial.begin(115200);
  senzor.begin();
  pinMode(21, OUTPUT);
  pinMode(47, OUTPUT);
  if (SERVO_OMOGUCEN) ledcAttach(14, 50, 14);
  lab_mqtt_subscribe(COMMAND);
}

void obradi(Poruka p) {
  Izazov zahtjev = izazovi[p.izazov % 8];
  bool svjeze = zahtjev.broj == p.izazov && zahtjev.sesija == sesija &&
                millis() - zahtjev.vrijeme <= ROK_NADZORA_MS;
  if (p.radnja == HEARTBEAT) {
    if (p.sesija == sesija && svjeze && zahtjev.vrijeme != zadnjiOdgovor) {
      online = true;
      zadnjiOdgovor = zahtjev.vrijeme;
    }
    return;
  }
  // Tek nakon provjera pločica postavlja cilj i objavljuje razlog ACK-a.
  int razlog = 0;
  if (p.sesija != sesija) razlog = 4;
  else if (!svjeze) razlog = 2;
  else if (p.radnja != OPEN && p.radnja != CLOSE && p.radnja != AUTO) razlog = 3;
  else if (p.id <= zadnjiId) razlog = 1;
  else if (!online) razlog = 5;
  else if (isnan(t) && p.radnja != AUTO) razlog = 6;
  else { zadnjiId = p.id; nacin = p.radnja; }
  lab_mqtt_ack(ACK, p.id, p.radnja, razlog, sesija, nacin, izlazi());
}

void loop() {
  unsigned long sada = millis();
  if (online && sada - zadnjiOdgovor > ROK_NADZORA_MS) {
    online = false; nacin = AUTO; zadnjiId = 0; ++sesija;
  }
  if (seq == 0 || sada - prethodnoMjerenje >= INTERVAL_MS) {
    prethodnoMjerenje = sada;
    t = ocitaj();
    if (isnan(t)) { automatski = false; nacin = AUTO; }
    else {
      automatski = odluka(t, automatski);
      if (t >= ALARM_UKLJUCI_C) alarm = true;
      else if (t <= ALARM_ISKLJUCI_C) alarm = false;
    }
    ++seq;
    unsigned long vrijeme = millis();
    if (!isnan(t)) { ++brojValjanog; vrijemeValjanog = vrijeme; zadnjiValjani = t; }
    izazovi[seq % 8] = {seq, sesija, vrijeme};
    Serial.print("device=u07 boot="); Serial.print(oznakaPokretanja());
    Serial.print(" seq="); Serial.print(seq);
    Serial.print(" t_ms="); Serial.print(vrijeme);
    Serial.print(" T_C="); Serial.print(t);
    Serial.print(" sample_seq="); Serial.println(brojValjanog);
    lab_mqtt_subscribe(COMMAND); // Obnovi pretplatu nakon prekida brokera.
    lab_mqtt_state(STATE, seq, vrijeme, isnan(t) ? -1000000 : round(t * 1000),
                   nacin, izlazi(), isnan(t) ? -1 : int(alarm), online, sesija, brojValjanog, vrijemeValjanog,
                   isnan(zadnjiValjani) ? -1000000 : round(zadnjiValjani * 1000), alarm);
  }
  Poruka p;
  while (primi(p)) obradi(p);
  izlazi();
  delay(50);
}
