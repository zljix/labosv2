#include "ulazi.h"
#include "ventil.h"
#include "mreza.h"

const unsigned long INTERVAL_MS = 2000;
unsigned long uzorak = 0;
Radnja nacin = AUTO;
bool automatski = false;
Poruka potvrda = {0, BEZ_NAREDBE};
bool prihvacena = false;

bool postaviIzlaze(float t) {
  bool otvoren = !isnan(t) && (nacin == AUTO ? automatski : nacin == OPEN);
  digitalWrite(21, otvoren);
  digitalWrite(47, isnan(t));
  ledcWrite(14, otvoren ? 1638 : 819);
  return otvoren;
}

void setup() {
  Serial.begin(115200);
  senzor.begin();
  pinMode(21, OUTPUT);
  pinMode(47, OUTPUT);
  ledcAttach(14, 50, 14);
}

void loop() {
  unsigned long pocetak = millis();
  float t = ocitaj();
  if (isnan(t)) { automatski = false; nacin = AUTO; }
  else { automatski = odluka(t, automatski); }

  ++uzorak;
  unsigned long vrijeme = millis();
  bool otvoren = postaviIzlaze(t);
  Serial.print("device=u07 boot="); Serial.print(oznakaPokretanja());
  Serial.print(" seq="); Serial.print(uzorak);
  Serial.print(" t_ms="); Serial.print(vrijeme);
  Serial.print(" T_C="); Serial.println(t);

  // POST /api/state prijavljuje mjerenje i rezultat prethodne naredbe.
  if (posaljiStanje(uzorak, vrijeme, t, nacin, otvoren, potvrda, prihvacena)) {
    // GET /api/command dohvaća naredbu koju je učenik poslao preglednikom.
    Poruka poruka = preuzmiNaredbu();
    if (poruka.radnja != BEZ_NAREDBE && poruka.id > potvrda.id) {
      prihvacena = poruka.radnja == AUTO || !isnan(t);
      if (prihvacena) nacin = poruka.radnja;
      potvrda = poruka;
    }
  } else { nacin = AUTO; }

  postaviIzlaze(t);
  unsigned long trajanje = millis() - pocetak;
  if (trajanje < INTERVAL_MS) delay(INTERVAL_MS - trajanje);
}
