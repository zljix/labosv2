from machine import Pin, PWM
from time import ticks_ms, ticks_diff, sleep_ms
from ulazi import ocitaj
from ventil import odluka
from mreza import post_json, POKRETANJE

INTERVAL_MS = 2000
led = Pin(21, Pin.OUT)
greska = Pin(47, Pin.OUT)
servo = PWM(Pin(14), freq=50)
uzorak = 0
nacin = "AUTO"
automatski = False
ack_id, ack_radnja, prihvacena = 0, "", False


def postavi_izlaze(temperatura):
    otvoren = temperatura is not None and (automatski if nacin == "AUTO" else nacin == "OPEN")
    led.value(otvoren)
    greska.value(temperatura is None)
    servo.duty_ns(2000000 if otvoren else 1000000)
    return otvoren


while True:
    pocetak = ticks_ms()
    try:
        t = ocitaj()
        automatski = odluka(t, automatski)
    except Exception:
        t = None
        automatski = False
        nacin = "AUTO"

    uzorak += 1
    vrijeme = ticks_ms()
    otvoren = postavi_izlaze(t)
    print("device=u07 boot=%s seq=%d t_ms=%d T_C=%s" % (POKRETANJE, uzorak, vrijeme, t))

    # POST /api/update šalje mjerenje i potvrdu iz prethodne razmjene.
    odgovor = post_json(uzorak, vrijeme, t, nacin, otvoren, ack_id, ack_radnja, prihvacena)
    if odgovor is None:
        nacin = "AUTO"
    elif odgovor["command"] and odgovor["cmd_id"] > ack_id:
        radnja = odgovor["command"]
        prihvacena = radnja == "AUTO" or (t is not None and radnja in ("OPEN", "CLOSE"))
        if prihvacena:
            nacin = radnja
        ack_id, ack_radnja = odgovor["cmd_id"], radnja

    # Tek obrada u ovom programu mijenja LED i cilj zaklopke.
    postavi_izlaze(t)
    sleep_ms(max(1, INTERVAL_MS - ticks_diff(ticks_ms(), pocetak)))
