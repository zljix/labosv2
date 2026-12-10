#pragma once
#include "postaja_sim.h"
#include "ulazi.h"
Izlazi izlazi;
VentModel model(izlazi);
Config postavke{0,1200,1700,1000,2000,50,true};
void setup() {
  Serial.begin(115200);
  senzor.begin();
  model.begin(postavke);
  Serial.println("Program A");
}
void loop() {
  float temperatura;
  if (correctedTemperature(ocitaj(), postavke.offsetC, temperatura)) {
    bool otvoren = temperatura >= 27 || (temperatura > 26 && model.target() == Target::Open);
    model.setTarget(otvoren ? Target::Open : Target::Closed);
    Serial.println(temperatura);
  }
  delay(200);
}
