# Program B upravlja istim izlazima prema vremenskom rasporedu.
from time import ticks_ms, ticks_diff, sleep_ms
from vent_model_ucenik import VentModel
from postaja_sim import CONFIG, Izlazi

def pokreni():
    model = VentModel(CONFIG, Izlazi())
    print('Program B', model.begin())
    pocetak = ticks_ms()
    while True:
        proteklo = ticks_diff(ticks_ms(), pocetak)
        print('Program B', proteklo, model.set_target(3000 <= proteklo < 7000))
        sleep_ms(300)
