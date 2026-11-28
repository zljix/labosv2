"""Prijenos u virtualni broker. Brojevi tema povezuju state, command i ack."""
import lab_mqtt as broker

STATE, COMMAND, ACK = 1, 2, 3
RADNJE = ("HEARTBEAT", "OPEN", "CLOSE", "AUTO", "NEPOZNATO")
POKRETANJE = "".join("%04x" % broker.boot(i) for i in range(4))


def pretplati():
    broker.subscribe(COMMAND)


def objavi(seq, vrijeme, t, nacin, otvoren, alarm, online, sesija,
           broj_valjanog, vrijeme_valjanog, zadnji_valjani, memorija):
    temperatura = -1000000 if t is None else round(t * 1000)
    valjani = -1000000 if zadnji_valjani is None else round(zadnji_valjani * 1000)
    broker.state(STATE, seq, vrijeme, temperatura, nacin, int(otvoren), alarm, int(online), sesija,
                 broj_valjanog, vrijeme_valjanog, valjani, int(memorija))


def primi():
    if not broker.read():
        return None
    return tuple(broker.field(i) for i in range(4))  # radnja, cmd_id, izazov, sesija


def potvrdi(ident, radnja, razlog, sesija, nacin, otvoren):
    broker.ack(ACK, ident, radnja, razlog, sesija, nacin, int(otvoren))
