#pragma once
// Prijenos u virtualni broker. Na postaji iste uloge obavljaju MQTT klijent i broker.
extern "C" int lab_mqtt_boot(int);
extern "C" int lab_mqtt_subscribe(int);
extern "C" int lab_mqtt_state(int, int, int, int, int, int, int, int, int, int, int, int, int);
extern "C" int lab_mqtt_read();
extern "C" int lab_mqtt_field(int);
extern "C" int lab_mqtt_ack(int, int, int, int, int, int, int);

enum Tema { STATE = 1, COMMAND = 2, ACK = 3 };
enum Radnja { HEARTBEAT, OPEN, CLOSE, AUTO, NEPOZNATO };
struct Poruka { int radnja, id, izazov, sesija; };
const char *oznakaPokretanja() {
  static char oznaka[17] = {};
  const char znakovi[] = "0123456789abcdef";
  for (int dio = 0; dio < 4; ++dio) {
    unsigned vrijednost = lab_mqtt_boot(dio);
    for (int i = 3; i >= 0; --i) {
      oznaka[4 * dio + i] = znakovi[vrijednost & 15];
      vrijednost >>= 4;
    }
  }
  return oznaka;
}
bool primi(Poruka &p) {
  if (!lab_mqtt_read()) return false;
  p = {lab_mqtt_field(0), lab_mqtt_field(1), lab_mqtt_field(2), lab_mqtt_field(3)};
  return true;
}
