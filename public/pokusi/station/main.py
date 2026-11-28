from machine import Pin
from time import ticks_ms, ticks_diff, sleep_ms
from ulazi import ocitaj
from ucenik import moj_otvor, moj_alarm, moja_naredba
from mreza import POKRETANJE, primi, posalji, izvor, zapisi_lokalno, zapisi_ishod

LED_CILJA, LED_ALARMA = Pin(21, Pin.OUT), Pin(47, Pin.OUT)
NIZ = (26, 27, 30, None, 29, 28)
nacin, otvor, alarm, online = "AUTO", False, False, False
t, ack, slanje, zadnji_kontakt = None, None, None, None
prethodni_izvor, broj, zadnji_id, vrijeme_slanja = -1, 0, 0, None
pocetak_niza, prethodno_mjerenje = 0, None


def cilj():
    return t is not None and (otvor if nacin == "AUTO" else nacin == "OPEN")


def izlazi():
    LED_CILJA.value(cilj())
    LED_ALARMA.value((ticks_ms() // 250) % 2 if t is None else alarm)


while True:
    sada = ticks_ms()
    if online and ticks_diff(sada, zadnji_kontakt) > 6000:
        online, nacin, ack = False, "AUTO", None
    odabir = izvor()
    if odabir != prethodni_izvor:
        prethodni_izvor, pocetak_niza, prethodno_mjerenje = odabir, sada, None
    if prethodno_mjerenje is None or ticks_diff(sada, prethodno_mjerenje) >= 2000:
        prethodno_mjerenje = sada
        if odabir:
            t = NIZ[min(5, ticks_diff(sada, pocetak_niza) // 8000)]
        else:
            try:
                t = ocitaj()
            except (ValueError, OSError):
                t = None
        if t is None:
            otvor, nacin = False, "AUTO"
        else:
            otvor, alarm = moj_otvor(t, otvor), moj_alarm(t, alarm)
        broj += 1
        dovrseno = ticks_ms()
        izlazi()
        zapisi_lokalno(broj, dovrseno, t, nacin, cilj(), alarm, online, odabir)
        print("LOCAL_UPDATED", broj, dovrseno, t)

    # Čitanje odgovora ne zaustavlja sljedeću pretvorbu na lokalnoj pločici.
    odgovor = primi()
    if odgovor and slanje == odgovor.get("sequence") and odgovor.get("boot_id") == POKRETANJE and odgovor.get("device_id") == "u07":
        slanje = None
        if odgovor["type"] in ("command", "no_command"):
            online, zadnji_kontakt = True, ticks_ms()
        if odgovor["type"] == "command":
            ident, radnja = odgovor["cmd_id"], odgovor["command"]
            if ident <= zadnji_id:
                razlog = "DUPLICATE"
            elif not moja_naredba(radnja):
                razlog = "BAD_ACTION"
            elif t is None and radnja != "AUTO":
                razlog = "BAD_MEASUREMENT"
            else:
                razlog, nacin = "ACCEPTED", radnja
            zadnji_id = max(ident, zadnji_id)
            izlazi()
            zapisi_ishod(ident, nacin, cilj())
            ack = dict(cmd_id=ident, accepted=razlog == "ACCEPTED", reason=razlog,
                       mode="AUTO" if nacin == "AUTO" else "MANUAL",
                       target="OPEN" if cilj() else "CLOSED")
    if slanje is None and (vrijeme_slanja is None or ticks_diff(ticks_ms(), vrijeme_slanja) >= 500):
        slanje, vrijeme_slanja = broj, ticks_ms()
        posalji(broj, dovrseno, t, nacin, cilj(), alarm, online, odabir, ack)
        ack = None
    izlazi()
    sleep_ms(50)
