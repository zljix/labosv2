# Virtualna postaja. Pločica je TCP klijent na portu 8765.
# Svaki JSON objekt završava jednim znakom novog retka.
import json
import lab_station as postaja

POKRETANJE = postaja.bootText()


def izvor():
    return postaja.source()


def zapisi_lokalno(broj, ms, t, nacin, otvoren, memorija, online, simulacija):
    postaja.local(broj, ms, -1000000 if t is None else round(t * 1000),
                  ("OPEN", "CLOSE", "AUTO").index(nacin) + 1,
                  int(otvoren), int(memorija), int(online), simulacija)


def zapisi_ishod(ident, nacin, otvoren):
    postaja.applied(ident, ("OPEN", "CLOSE", "AUTO").index(nacin) + 1, int(otvoren))


def posalji(broj, ms, t, nacin, otvoren, memorija, online, simulacija, ack):
    poruka = dict(type="telemetry", device_id="u07", boot_id=POKRETANJE,
                  sequence=broj, attempt_time_ms=ms, source="SIMULACIJA" if simulacija else "SENZOR",
                  valid=t is not None, temperature_c=t, mode="AUTO" if nacin == "AUTO" else "MANUAL",
                  target="OPEN" if otvoren else "CLOSED", physical_state="UNKNOWN",
                  communication_state="ONLINE" if online else "OFFLINE",
                  alarm_state="UNKNOWN" if t is None else ("ON" if memorija else "OFF"))
    if ack is not None:
        poruka["ack"] = ack
    postaja.writeLine(json.dumps(poruka) + "\n")


def primi():
    redak = postaja.readLine()
    return json.loads(redak) if redak else None
