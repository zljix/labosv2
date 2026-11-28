"""Prijenos do HTTP usluge u Labosu. Za rad na pločici koristi program za postaju."""
import lab_http

RADNJE = ("", "OPEN", "CLOSE", "AUTO")
POKRETANJE = "".join("%04x" % lab_http.boot(i) for i in range(4))


def post_json(seq, vrijeme, temperatura, nacin, cilj, ack_id, radnja, prihvacena):
    # Funkcionalni model prenosi temperaturu u tisućinkama stupnja.
    t = -1000000 if temperatura is None else round(temperatura * 1000)
    odgovor = lab_http.state(seq, vrijeme, t, nacin != "AUTO", int(cilj),
                             ack_id, RADNJE.index(radnja), int(prihvacena))
    if odgovor < 0:
        return None
    return {"cmd_id": odgovor // 4, "command": RADNJE[odgovor % 4]}
