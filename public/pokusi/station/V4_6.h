#pragma once
#include <string.h>

// Cilj otvora ima dva praga. Između njih zadržava prethodno stanje.
constexpr float PRAG_OTVARANJA_C = 27.0f;
constexpr float PRAG_ZATVARANJA_C = 26.0f;

bool mojOtvor(float temperatura, bool prethodni) {
  if (temperatura >= PRAG_OTVARANJA_C) return true;
  if (temperatura <= PRAG_ZATVARANJA_C) return false;
  return prethodni;
}

bool mojAlarm(float temperatura, bool prethodni) {
  // Alarm se uključuje na 30 °C, isključuje na 28 °C.
  if (temperatura >= 30.0f) return true;
  if (temperatura <= 28.0f) return false;
  return prethodni;
}

bool mojaNaredba(const char* tekst, size_t n) {
  // Jedine dopuštene naredbe su OPEN, CLOSE i AUTO.
  return (n == 4 && memcmp(tekst, "OPEN", 4) == 0) ||
         (n == 5 && memcmp(tekst, "CLOSE", 5) == 0) ||
         (n == 4 && memcmp(tekst, "AUTO", 4) == 0);
}
