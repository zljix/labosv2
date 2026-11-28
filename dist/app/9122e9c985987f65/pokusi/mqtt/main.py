from machine import Pin, PWM
from time import ticks_ms, ticks_diff, sleep_ms
from ulazi import ocitaj
from ventil import odluka
from mreza import POKRETANJE, pretplati, objavi, primi, potvrdi

INTERVAL_MS = 2000
ROK_NADZORA_MS = 6000
ALARM_UKLJUCI_C, ALARM_ISKLJUCI_C = 30.0, 28.0
LED = Pin(21, Pin.OUT)
LED_ALARM = Pin(47, Pin.OUT)
SERVO_OMOGUCEN = False
SERVO = PWM(Pin(14), freq=50) if SERVO_OMOGUCEN else None
AUTO, OPEN, CLOSE = 3, 1, 2

nacin, sesija, zadnji_id = AUTO, 1, 0
automatski, alarm, online = False, False, False
t, zadnji_odgovor, prethodno_mjerenje = None, None, None
seq, izazovi = 0, {}
broj_valjanog, vrijeme_valjanog, zadnji_valjani = 0, 0, None
pretplati()


def izlazi():
    otvoren = t is not None and (automatski if nacin == AUTO else nacin == OPEN)
    LED.value(otvoren)
    LED_ALARM.value((ticks_ms() // 250) % 2 if t is None else alarm)
    if SERVO is not None:
        SERVO.duty_ns(2000000 if otvoren else 1000000)
    return otvoren


while True:
    sada = ticks_ms()
    # Samo odgovor nadzorne aplikacije na novi izazov održava ručni način.
    if online and ticks_diff(sada, zadnji_odgovor) > ROK_NADZORA_MS:
        online, nacin, zadnji_id, sesija = False, AUTO, 0, sesija + 1
        izazovi = {}

    if prethodno_mjerenje is None or ticks_diff(sada, prethodno_mjerenje) >= INTERVAL_MS:
        prethodno_mjerenje = sada
        try:
            t = ocitaj()
            automatski = odluka(t, automatski)
            if t >= ALARM_UKLJUCI_C:
                alarm = True
            elif t <= ALARM_ISKLJUCI_C:
                alarm = False
        except Exception:
            t, automatski, nacin = None, False, AUTO
        seq += 1
        vrijeme = ticks_ms()
        if t is not None:
            broj_valjanog += 1
            vrijeme_valjanog, zadnji_valjani = vrijeme, t
        izazovi[seq] = vrijeme
        izazovi.pop(seq - 8, None)
        print("device=u07 boot=%s seq=%d t_ms=%d T_C=%s sample_seq=%d" % (POKRETANJE, seq, vrijeme, t, broj_valjanog))
        pretplati()  # Obnovi pretplatu nakon prekida brokera.
        objavi(seq, vrijeme, t, nacin, izlazi(), -1 if t is None else int(alarm), online, sesija,
               broj_valjanog, vrijeme_valjanog, zadnji_valjani, alarm)

    poruka = primi()
    while poruka is not None:
        radnja, ident, zahtjev, izvor = poruka
        izdan = izazovi.get(zahtjev)
        svjeze = izdan is not None and 0 <= ticks_diff(ticks_ms(), izdan) <= ROK_NADZORA_MS
        if radnja == 0:
            if izvor == sesija and svjeze and izdan != zadnji_odgovor:
                online, zadnji_odgovor = True, izdan
        else:
            # Razlog ACK-a nastaje na pločici. Broker ga prenosi nadzornoj stranici.
            if izvor != sesija:
                razlog = 4
            elif ident <= zadnji_id:
                razlog = 1
            elif not svjeze:
                razlog = 2
            else:
                zadnji_id = ident
                if radnja not in (OPEN, CLOSE, AUTO):
                    razlog = 3
                elif not online or (t is None and radnja != AUTO):
                    razlog = 5
                else:
                    razlog, nacin = 0, radnja
            potvrdi(ident, radnja, razlog, sesija, nacin, izlazi())
        poruka = primi()
    izlazi()
    sleep_ms(50)
