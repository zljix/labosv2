#include "ulazi.h"
#include "ucenik.h"
#include "mreza.h"

const float NIZ[] = {26, 27, 30, NAN, 29, 28};
int nacin = AUTO, izvor = -1, broj = 0;
int sesija = 1, najvecaNaredba = 0, zakup = 0, proba = 0, cekaProbu = 0;
unsigned long zadnjeMjerenje, pocetakNiza, zadnjiKontakt, vrijemeZakupa, zadnjaProba;
unsigned long izdano[5] = {};
float t = NAN;
bool otvor = false, alarm = false, online = false;

bool cilj() { return !isnan(t) && (nacin == AUTO ? otvor : nacin == OPEN); }

void izlazi() {
  digitalWrite(21, cilj());
  digitalWrite(47, isnan(t) ? (millis() / 250) % 2 : alarm);
}

void setup() {
  Serial.begin(115200);
  senzor.begin();
  pinMode(21, OUTPUT);
  pinMode(47, OUTPUT);
  lab_station_subscribe();
}

void obradiPoruke() {
  int vrsta;
  while ((vrsta = lab_station_read()) != 0) {
    int id = lab_station_field(0);
    if (vrsta == PROBE_REPLY) {
      if (id == cekaProbu) cekaProbu = 0;
      continue;
    }
    int izazov = lab_station_field(1), epoha = lab_station_field(2);
    bool svjez = izazov > 0 && izazov <= zakup && zakup - izazov < 5 &&
                 millis() - izdano[izazov % 5] <= 6000;
    if (vrsta == LEASE_ACK) {
      if (epoha == sesija && svjez) { online = true; zadnjiKontakt = izdano[izazov % 5]; }
      continue;
    }
    int radnja = lab_station_field(3), razlog = 0;
    if (epoha != sesija || !online) razlog = 3;
    else if (!svjez) razlog = 4;
    else if (id <= najvecaNaredba) razlog = 2;
    else {
      najvecaNaredba = id;
      const char* tekst = naziv(radnja);
      if (!mojaNaredba(tekst, strlen(tekst))) razlog = 1;
      else if (isnan(t) && radnja != AUTO) razlog = 5;
      else nacin = radnja;
    }
    izlazi();
    lab_station_result(id, razlog, nacin, cilj()); // Potvrda na temi state.
  }
}

void loop() {
  unsigned long sada = millis();
  if (online && sada - zadnjiKontakt > 6000) {
    online = false; nacin = AUTO; ++sesija; cekaProbu = 0;
  }
  int noviIzvor = lab_station_source();
  bool promjena = noviIzvor != izvor;
  if (promjena) { izvor = noviIzvor; pocetakNiza = sada; }
  if (promjena || broj == 0 || sada - zadnjeMjerenje >= 2000) {
    zadnjeMjerenje = sada;
    unsigned long korak = (sada - pocetakNiza) / 8000;
    t = izvor ? NIZ[korak < 6 ? korak : 5] : ocitaj();
    if (isnan(t)) { otvor = false; nacin = AUTO; }
    else { otvor = mojOtvor(t, otvor); alarm = mojAlarm(t, alarm); }
    ++broj;
    int ms = millis(), vrijednost = isnan(t) ? -1000000 : round(t * 1000);
    izlazi();
    lab_station_local(broj, ms, vrijednost, nacin, cilj(), alarm, online, izvor);
    lab_station_telemetry(broj, ms, vrijednost, nacin, cilj(), alarm, online, izvor);
    Serial.print("LOCAL_UPDATED "); Serial.print(broj);
    Serial.print(" "); Serial.print(ms); Serial.print(" "); Serial.println(t);
  }
  sada = millis();
  if (!zakup || sada - vrijemeZakupa >= 1000) {
    vrijemeZakupa = sada;
    ++zakup; izdano[zakup % 5] = sada;
    lab_station_lease(zakup, sesija, najvecaNaredba);
  }
  obradiPoruke();
  if (online && sada - zadnjaProba >= 15000) {
    zadnjaProba = sada; cekaProbu = ++proba;
    lab_station_probe(proba); // Proba mjeri odgodu aplikacije odvojeno od naredbi.
  }
  izlazi();
  delay(50);
}
