#pragma once
#include "VentModelUcenik.h"
#include <Arduino.h>

class Izlazi : public VentHardware {
  bool attached = false;
public:
  uint32_t now() const override { return millis(); }
  bool sensorBegin() override { pinMode(21, OUTPUT); return true; }
  bool servoBegin(const Config&) override { attached = ledcAttach(14, 50, 14); return attached; }
  bool servoAttached() const override { return attached; }
  SensorRequest request() override { return {true, millis()}; }
  float readRaw() override { return 25.0f; }
  void writePulse(int us) override { ledcWrite(14, uint32_t(us) * 16383UL / 20000UL); }
  void targetLed(bool on) override { digitalWrite(21, on ? HIGH : LOW); }
};
