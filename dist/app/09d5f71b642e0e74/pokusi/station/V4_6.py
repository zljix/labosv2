# Cilj otvora ima dva praga. Između njih zadržava prethodno stanje.
PRAG_OTVARANJA_C = 27.0
PRAG_ZATVARANJA_C = 26.0


def moj_otvor(temperatura, prethodni):
    if temperatura >= PRAG_OTVARANJA_C:
        return True
    if temperatura <= PRAG_ZATVARANJA_C:
        return False
    return prethodni


def moj_alarm(temperatura, prethodni):
    # Alarm se uključuje na 30 °C, isključuje na 28 °C.
    if temperatura >= 30.0:
        return True
    if temperatura <= 28.0:
        return False
    return prethodni


def moja_naredba(tekst):
    # Jedine dopuštene naredbe su OPEN, CLOSE i AUTO.
    return tekst in ("OPEN", "CLOSE", "AUTO")
