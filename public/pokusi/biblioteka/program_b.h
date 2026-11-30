#pragma once
#include "postaja_sim.h"
Izlazi izlazi;
VentModel model(izlazi);
Config postavke{0,1200,1700,1000,2000,50,true};
uint32_t pocetak;
void setup() {
  Serial.begin(115200);
  model.begin(postavke);
  pocetak = millis();
  Serial.println("Program B");
}
void loop() {
  uint32_t proteklo = millis() - pocetak;
  bool otvoren = proteklo >= 3000 && proteklo < 7000;
  model.setTarget(otvoren ? Target::Open : Target::Closed);
  Serial.println(proteklo);
  delay(300);
}
