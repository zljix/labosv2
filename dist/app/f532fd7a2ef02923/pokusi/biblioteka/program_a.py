# Program A donosi odluku iz novog očitanja senzora.
from time import sleep_ms
from ulazi import ocitaj
from vent_model_ucenik import VentModel, corrected_temperature
from postaja_sim import CONFIG, Izlazi

def pokreni():
    model = VentModel(CONFIG, Izlazi())
    print('Program A', model.begin())
    while True:
        valjano, temperatura = corrected_temperature(ocitaj(), CONFIG['offset_c'])
        if valjano:
            otvoren = temperatura >= 27 or (temperatura > 26 and model.target())
            print('Program A', temperatura, model.set_target(otvoren))
        sleep_ms(200)
